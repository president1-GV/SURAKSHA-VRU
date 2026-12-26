import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/server'

const STATUS_TIMEOUT_MS = 6_000
const ACTION_TIMEOUT_MS = 25_000
const MAX_BODY_BYTES = 16 * 1024
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQ = 60
const RATE_LIMIT_MAX_KEYS = 500
const BLOCKED_CV_HOSTS = new Set(['metadata.google.internal', '169.254.169.254'])

const ALLOWED_ACTIONS = new Set([
  'status',
  'state',
  'start',
  'step',
  'pause',
  'resume',
  'stop',
  'reset',
  'run-sumo',
])
const ALLOWED_VISIBILITIES = new Set(['CLEAR_DAY', 'NIGHT_LOW_LIGHT', 'HEAVY_RAIN'])
const SCENARIO_ID_RE = /^S(?:0[1-9]|1[0-9]|2[0-5])$/

const userBuckets = new Map<string, number[]>()

function checkRateLimit(userId: string): { allowed: boolean; retryAfterS: number } {
  const now = Date.now()
  if (userBuckets.size > RATE_LIMIT_MAX_KEYS) {
    for (const [k, ts] of userBuckets.entries()) {
      const fresh = ts.filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
      if (fresh.length === 0) userBuckets.delete(k)
      else userBuckets.set(k, fresh)
    }
  }
  const existing = (userBuckets.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  if (existing.length >= RATE_LIMIT_MAX_REQ) {
    const oldest = existing[0]
    return {
      allowed: false,
      retryAfterS: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)),
    }
  }
  existing.push(now)
  userBuckets.set(userId, existing)
  return { allowed: true, retryAfterS: 0 }
}

function resolveWorkerBaseUrl(): string | null {
  const raw = (process.env.CV_SERVICE_URL || process.env.NEXT_PUBLIC_CV_SERVICE_URL || '').trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    const host = parsed.hostname.toLowerCase()
    if (BLOCKED_CV_HOSTS.has(host) || host.startsWith('169.254.')) return null
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

function clampFinite(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function buildWorkerHeaders(hasJsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {}
  if (hasJsonBody) headers['Content-Type'] = 'application/json'
  const apiKey = (process.env.CV_API_KEY || '').trim()
  if (apiKey) headers['X-API-Key'] = apiKey
  return headers
}

async function requireAuthenticatedUser(): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !supabaseKey) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication is not configured' }, { status: 503 }),
    }
  }
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    }
  }
  const userId = typeof data.claims.sub === 'string' && data.claims.sub ? data.claims.sub : 'anonymous'
  return { ok: true, userId }
}

/**
 * GET /api/simulation/worker
 * Authenticated health probe to the backend CV / SUMO worker.
 * Always returns HTTP 200 with structured `worker_online` status so the UI can
 * seamlessly operate in Online (SUMO/TraCI or Python Engine) or Offline Mode.
 */
export async function GET() {
  const auth = await requireAuthenticatedUser()
  if (!auth.ok) return auth.response

  const baseUrl = resolveWorkerBaseUrl()
  if (!baseUrl) {
    return NextResponse.json({
      worker_online: false,
      worker_mode: 'OFFLINE',
      configured: false,
      api_key_configured: Boolean((process.env.CV_API_KEY || '').trim()),
      reason: 'CV_SERVICE_URL is not configured on this deployment. Using local offline simulation engine.',
      checked_at: new Date().toISOString(),
    })
  }

  const startedAt = Date.now()
  try {
    const res = await fetch(`${baseUrl}/api/simulation/status`, {
      method: 'GET',
      headers: buildWorkerHeaders(false),
      cache: 'no-store',
      signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
    })
    const latencyMs = Date.now() - startedAt
    if (!res.ok) {
      return NextResponse.json({
        worker_online: false,
        worker_mode: 'OFFLINE',
        configured: true,
        api_key_configured: Boolean((process.env.CV_API_KEY || '').trim()),
        upstream_status: res.status,
        latency_ms: latencyMs,
        reason: `Upstream worker returned HTTP ${res.status}. Switching to local offline simulation mode.`,
        checked_at: new Date().toISOString(),
      })
    }

    const data = (await res.json()) as {
      worker_mode?: string
      sumo?: Record<string, unknown>
      current_run?: Record<string, unknown>
    }
    const sumoAvailable = Boolean(data?.sumo?.sumo_available)
    return NextResponse.json({
      worker_online: true,
      worker_mode: sumoAvailable ? 'ONLINE_SUMO_TRACI' : 'ONLINE_PYTHON_FALLBACK',
      configured: true,
      api_key_configured: Boolean((process.env.CV_API_KEY || '').trim()),
      latency_ms: latencyMs,
      sumo: data?.sumo ?? null,
      current_run: data?.current_run ?? null,
      checked_at: new Date().toISOString(),
    })
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
    return NextResponse.json({
      worker_online: false,
      worker_mode: 'OFFLINE',
      configured: true,
      api_key_configured: Boolean((process.env.CV_API_KEY || '').trim()),
      latency_ms: Date.now() - startedAt,
      reason: isTimeout
        ? 'Worker health probe timed out. Using local offline simulation mode.'
        : 'Unable to reach remote simulation worker. Using local offline simulation mode.',
      checked_at: new Date().toISOString(),
    })
  }
}

/**
 * POST /api/simulation/worker
 * Authenticated server-side proxy for controlling the remote simulation worker
 * with strict action whitelist, bounds validation, rate limiting, and server-only X-API-Key.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser()
  if (!auth.ok) return auth.response

  const limit = checkRateLimit(auth.userId)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterS) } }
    )
  }

  const baseUrl = resolveWorkerBaseUrl()
  if (!baseUrl) {
    return NextResponse.json(
      { error: 'Simulation worker URL is not configured on this deployment', worker_mode: 'OFFLINE' },
      { status: 503 }
    )
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase()
  if (!ct.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }

  const declaredLen = request.headers.get('content-length')
  if (declaredLen !== null) {
    const parsedLen = Number(declaredLen)
    if (!Number.isFinite(parsedLen) || parsedLen <= 0 || parsedLen > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request body exceeds 16 KB limit' }, { status: 413 })
    }
  }

  const rawBody = await request.text()
  if (!rawBody || Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Request body exceeds 16 KB limit' }, { status: 413 })
  }

  let body: Record<string, unknown>
  try {
    const parsed = JSON.parse(rawBody)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'JSON body must be an object' }, { status: 400 })
    }
    body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : ''
  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ error: 'Unsupported simulation worker action' }, { status: 400 })
  }

  let path = `/api/simulation/${action}`
  let method: 'GET' | 'POST' = 'POST'
  let payload: string | undefined

  if (action === 'status' || action === 'state') {
    method = 'GET'
  } else if (action === 'start') {
    const scenarioId = typeof body.scenario_id === 'string' ? body.scenario_id.trim().toUpperCase() : 'S04'
    if (!SCENARIO_ID_RE.test(scenarioId)) {
      return NextResponse.json({ error: 'scenario_id must be S01–S25' }, { status: 400 })
    }
    const vis = typeof body.visibility === 'string' ? body.visibility : 'CLEAR_DAY'
    if (!ALLOWED_VISIBILITIES.has(vis)) {
      return NextResponse.json({ error: 'Invalid visibility value' }, { status: 400 })
    }
    const ttcHigh = clampFinite(body.ttc_high_s, 2.0, 0.5, 4.0)
    const ttcMed = Math.max(ttcHigh, clampFinite(body.ttc_medium_s, 4.0, 1.0, 6.0))
    payload = JSON.stringify({
      scenario_id: scenarioId,
      random_seed: Math.round(clampFinite(body.random_seed, 42, 0, 999999)),
      sim_speed: clampFinite(body.sim_speed, 1.0, 0.25, 4.0),
      pedestrian_flow: clampFinite(body.pedestrian_flow, 1.0, 0.5, 2.0),
      two_wheeler_flow: clampFinite(body.two_wheeler_flow, 1.0, 0.5, 2.0),
      traffic_density: clampFinite(body.traffic_density, 0.5, 0.1, 1.0),
      vehicle_speed_scale: clampFinite(body.vehicle_speed_scale, 1.0, 0.5, 1.8),
      crossing_x_m: clampFinite(body.crossing_x_m, 28.0, 18.0, 42.0),
      visibility: vis,
      ttc_high_s: ttcHigh,
      ttc_medium_s: ttcMed,
      duration_s: clampFinite(body.duration_s, 8.0, 3.0, 30.0),
    })
  } else if (action === 'step') {
    payload = JSON.stringify({
      steps: Math.round(clampFinite(body.steps, 1, 1, 20)),
    })
  } else if (action === 'run-sumo') {
    const seed = Math.round(clampFinite(body.seed, 42, 0, 999999))
    const durationS = clampFinite(body.duration_s, 14.0, 2.0, 40.0)
    const dtS = clampFinite(body.dt_s, 0.2, 0.1, 1.0)
    path = `/api/simulation/run-sumo?seed=${encodeURIComponent(String(seed))}&duration_s=${encodeURIComponent(String(durationS))}&dt_s=${encodeURIComponent(String(dtS))}`
  }

  try {
    const upstream = await fetch(`${baseUrl}${path}`, {
      method,
      headers: buildWorkerHeaders(Boolean(payload)),
      body: payload,
      cache: 'no-store',
      signal: AbortSignal.timeout(ACTION_TIMEOUT_MS),
    })
    if (upstream.status === 401 || upstream.status === 403) {
      return NextResponse.json(
        { error: 'Upstream worker rejected credentials. Verify CV_API_KEY matches on Vercel and Railway.' },
        { status: 502 }
      )
    }
    const text = await upstream.text()
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      return NextResponse.json(
        { error: 'Upstream simulation worker returned invalid JSON' },
        { status: 502 }
      )
    }
    return NextResponse.json(data, { status: upstream.status })
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
    return NextResponse.json(
      { error: isTimeout ? 'Simulation worker timed out' : 'Simulation worker unreachable — switch to Offline Mode.' },
      { status: isTimeout ? 504 : 502 }
    )
  }
}
