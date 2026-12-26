/**
 * Shared security utilities for Next.js Route Handlers:
 * 1. Distributed rate limiting (Upstash Redis REST when configured, bounded in-memory fallback).
 * 2. Streaming request body reader that aborts immediately when byte limit is exceeded
 *    (protects against spoofed Content-Length / chunked Transfer-Encoding DoS).
 * 3. Production HTTPS enforcement helper for upstream service URLs.
 */

const BLOCKED_HOSTS = new Set(['metadata.google.internal', '169.254.169.254', 'metadata'])

const memBuckets = new Map<string, number[]>()
const MAX_MEM_KEYS = 1000

export interface RateLimitResult {
  allowed: boolean
  retryAfterS: number
  backend: 'upstash' | 'memory'
}

export async function checkRateLimitDistributed(
  namespace: string,
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '')
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()

  if (upstashUrl && upstashToken) {
    try {
      const bucket = Math.floor(Date.now() / windowMs)
      const redisKey = `rl:${namespace}:${key}:${bucket}`
      const ttlSec = Math.max(1, Math.ceil(windowMs / 1000))
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', redisKey],
          ['EXPIRE', redisKey, ttlSec, 'NX'],
        ]),
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      })
      if (res.ok) {
        const out = (await res.json()) as Array<{ result?: number }>
        const count = Number(out?.[0]?.result ?? 1)
        const allowed = count <= maxRequests
        return {
          allowed,
          retryAfterS: allowed ? 0 : ttlSec,
          backend: 'upstash',
        }
      }
    } catch {
      // Fall through cleanly to local in-memory limiter if Redis transiently fails
    }
  }

  const now = Date.now()
  const fullKey = `${namespace}:${key}`
  if (memBuckets.size > MAX_MEM_KEYS) {
    for (const [k, ts] of memBuckets.entries()) {
      const fresh = ts.filter((t) => now - t < windowMs)
      if (fresh.length === 0) memBuckets.delete(k)
      else memBuckets.set(k, fresh)
    }
  }
  const existing = (memBuckets.get(fullKey) ?? []).filter((t) => now - t < windowMs)
  if (existing.length >= maxRequests) {
    const oldest = existing[0]
    return {
      allowed: false,
      retryAfterS: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
      backend: 'memory',
    }
  }
  existing.push(now)
  memBuckets.set(fullKey, existing)
  return { allowed: true, retryAfterS: 0, backend: 'memory' }
}

/**
 * Reads a Request body incrementally and cancels immediately if size exceeds `maxBytes`.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  const declaredLen = request.headers.get('content-length')
  if (declaredLen !== null) {
    const parsedLen = Number(declaredLen)
    if (!Number.isFinite(parsedLen) || parsedLen < 0) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header' }
    }
    if (parsedLen > maxBytes) {
      return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit` }
    }
  }

  if (!request.body) {
    return { ok: false, status: 413, error: `Request body must be between 1 byte and ${maxBytes} bytes` }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit` }
      }
      chunks.push(value)
    }
  } catch {
    return { ok: false, status: 400, error: 'Failed while reading request body stream' }
  }

  if (total === 0) {
    return { ok: false, status: 413, error: `Request body must be between 1 byte and ${maxBytes} bytes` }
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { ok: true, text: new TextDecoder('utf-8').decode(merged) }
}

/**
 * Resolves an upstream CV/SUMO worker URL safely (blocks metadata hosts and enforces HTTPS in production).
 */
export function resolveSafeCvServiceUrl(): string | null {
  const raw = (process.env.CV_SERVICE_URL || process.env.NEXT_PUBLIC_CV_SERVICE_URL || '').trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
    const isLocal = host === 'localhost' || host === '127.0.0.1'
    if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:' && !isLocal) {
      return null
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    if (
      BLOCKED_HOSTS.has(host) ||
      host.endsWith('.internal') ||
      host.startsWith('169.254.')
    ) {
      return null
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}
