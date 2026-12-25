import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/server'

const MAX_BODY_BYTES = 256 * 1024
const UPSTREAM_TIMEOUT_MS = 15_000

function resolveCvBaseUrl(): string | null {
  const raw = (process.env.CV_SERVICE_URL || process.env.NEXT_PUBLIC_CV_SERVICE_URL || '').trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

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

  const baseUrl = resolveCvBaseUrl()
  const hasApiKey = Boolean((process.env.CV_API_KEY || '').trim())
  return NextResponse.json({
    cv_service_configured: Boolean(baseUrl),
    cv_api_key_configured: hasApiKey,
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

  const baseUrl = resolveCvBaseUrl()
  if (!baseUrl) {
    return NextResponse.json(
      { error: 'CV service URL is not configured on this deployment' },
      { status: 503 }
    )
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  if (!contentType.includes('application/json')) {
    return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }

  const rawBody = await request.text()
  if (!rawBody || Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: `Request body must be between 1 byte and ${MAX_BODY_BYTES} bytes` },
      { status: 413 }
    )
  }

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
