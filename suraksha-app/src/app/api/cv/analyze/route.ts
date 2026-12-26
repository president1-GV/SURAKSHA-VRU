import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/server'
import {
  checkRateLimitDistributed,
  readBodyWithLimit,
  resolveSafeCvServiceUrl,
} from '@/lib/rate-limit'

const MAX_BODY_BYTES = 256 * 1024
const UPSTREAM_TIMEOUT_MS = 15_000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQ = 30

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: 'Authentication is not configured' }, { status: 503 })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const baseUrl = resolveSafeCvServiceUrl()
  const hasApiKey = Boolean((process.env.CV_API_KEY || '').trim())
  const distributedLimiter = Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || '').trim() &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()
  )
  return NextResponse.json({
    cv_service_configured: Boolean(baseUrl),
    cv_api_key_configured: hasApiKey,
    rate_limit_backend: distributedLimiter ? 'upstash' : 'memory',
  })
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: 'Authentication is not configured' }, { status: 503 })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userId = typeof data.claims.sub === 'string' && data.claims.sub ? data.claims.sub : 'anonymous'
  const limit = await checkRateLimitDistributed('cv_analyze', userId, RATE_LIMIT_MAX_REQ, RATE_LIMIT_WINDOW_MS)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterS) } }
    )
  }

  const baseUrl = resolveSafeCvServiceUrl()
  if (!baseUrl) {
    return NextResponse.json(
      { error: 'CV service URL is not configured (or non-HTTPS in production)' },
      { status: 503 }
    )
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  if (!contentType.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }

  const bodyRes = await readBodyWithLimit(request, MAX_BODY_BYTES)
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status })
  }
  const rawBody = bodyRes.text

  try {
    const parsed = JSON.parse(rawBody)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'JSON body must be an object' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  const apiKey = (process.env.CV_API_KEY || '').trim()
  if (apiKey) {
    headers['X-API-Key'] = apiKey
  }

  try {
    const upstream = await fetch(`${baseUrl}/analyze-tracks`, {
      method: 'POST',
      headers,
      body: rawBody,
      cache: 'no-store',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })

    if (upstream.status === 401 || upstream.status === 403) {
      return NextResponse.json(
        {
          error:
            'Upstream CV service rejected credentials. Verify CV_API_KEY matches identically on Vercel and Railway.',
          upstream_status: upstream.status,
        },
        { status: 502 }
      )
    }

    const upstreamText = await upstream.text()
    let upstreamJson: unknown
    try {
      upstreamJson = JSON.parse(upstreamText)
    } catch {
      return NextResponse.json(
        { error: 'Upstream CV service returned non-JSON response', upstream_status: upstream.status },
        { status: 502 }
      )
    }

    return NextResponse.json(upstreamJson, { status: upstream.status })
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
    return NextResponse.json(
      { error: isTimeout ? 'Upstream CV service timed out' : 'Failed to reach upstream CV service' },
      { status: isTimeout ? 504 : 502 }
    )
  }
}
