import { fromSupabaseUrl, withSupabase } from 'npm:@supabase/server@1'

const REVIEW_ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'ANALYST'])
const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'ADMIN'])
const VALID_STATUSES = new Set(['OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BODY_BYTES = 8 * 1024

interface ReviewPayload {
  risk_event_id: string
  review_status: string
  review_notes?: string
}

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''

async function readJsonWithLimit(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; data: ReviewPayload } | { ok: false; status: number; error: string }> {
  const lenHeader = req.headers.get('content-length')
  if (lenHeader !== null) {
    const n = Number(lenHeader)
    if (!Number.isFinite(n) || n < 0) return { ok: false, status: 400, error: 'Invalid Content-Length' }
    if (n > maxBytes) return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit` }
  }
  if (!req.body) return { ok: false, status: 400, error: 'Empty request body' }
  const reader = req.body.getReader()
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
    return { ok: false, status: 400, error: 'Invalid request body stream' }
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.byteLength
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder('utf-8').decode(merged)) as ReviewPayload }
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body' }
  }
}

export default {
  fetch: withSupabase(
    {
      auth: 'user',
      issuer: supabaseUrl ? fromSupabaseUrl(supabaseUrl) : undefined,
    },
    async (req, ctx) => {
      if (req.method !== 'POST') {
        return Response.json({ error: 'Method not allowed' }, { status: 405 })
      }

      const appRole = ctx.userClaims?.appMetadata?.role
      const role = typeof appRole === 'string' ? appRole : 'VIEWER'
      if (!REVIEW_ALLOWED_ROLES.has(role)) {
        return Response.json({ error: 'Insufficient permissions to review incidents' }, { status: 403 })
      }

      const parsedBody = await readJsonWithLimit(req, MAX_BODY_BYTES)
      if (!parsedBody.ok) {
        return Response.json({ error: parsedBody.error }, { status: parsedBody.status })
      }
      const body = parsedBody.data

      if (!body || typeof body.risk_event_id !== 'string' || !UUID_RE.test(body.risk_event_id)) {
        return Response.json({ error: 'Valid UUID risk_event_id is required' }, { status: 400 })
      }

      if (!VALID_STATUSES.has(body.review_status)) {
        return Response.json({ error: 'Valid review_status is required' }, { status: 400 })
      }

      const notes = typeof body.review_notes === 'string' ? body.review_notes.trim().slice(0, 2000) || null : null

      // Prefer atomic transactional RPC when deployed (prevents partial writes & locks row)
      const { data: rpcResult, error: rpcError } = await ctx.supabase.rpc('review_risk_event_atomic', {
        p_risk_event_id: body.risk_event_id,
        p_review_status: body.review_status,
        p_review_notes: notes,
      })

      if (!rpcError && rpcResult) {
        return Response.json(
          {
            incident: rpcResult,
            review_status: body.review_status,
            audit_logged: true,
            transactional: true,
          },
          { status: 201 },
        )
      }

      // If RPC rejected for auth/not-found/invalid-status, return immediately (do NOT fall back!)
      if (rpcError) {
        if (rpcError.code === '42501') {
          return Response.json({ error: 'Forbidden: cross-organisation or unauthorized review' }, { status: 403 })
        }
        if (rpcError.code === 'P0002') {
          return Response.json({ error: 'Risk event not found' }, { status: 404 })
        }
        if (rpcError.code === '22023') {
          return Response.json({ error: 'Invalid review_status' }, { status: 400 })
        }
        // Only fall back when RPC function is not yet deployed (`42883` / `PGRST202`)
        if (rpcError.code !== '42883' && rpcError.code !== 'PGRST202') {
          console.error('review_risk_event_atomic failed', rpcError.code)
          return Response.json({ error: 'Unable to record incident review' }, { status: 500 })
        }
      }

      // Pre-migration fallback with explicit cross-organisation ownership check
      const isAdmin = ADMIN_ROLES.has(role)
      const { data: targetEvent, error: evLookupErr } = await ctx.supabaseAdmin
        .from('risk_events')
        .select('id, camera_id')
        .eq('id', body.risk_event_id)
        .maybeSingle()

      if (evLookupErr || !targetEvent) {
        return Response.json({ error: 'Risk event not found' }, { status: 404 })
      }

      if (!isAdmin) {
        const [{ data: callerProfile }, { data: targetCam }] = await Promise.all([
          ctx.supabaseAdmin
            .from('profiles')
            .select('organisation_id')
            .eq('id', ctx.userClaims.id)
            .maybeSingle(),
          targetEvent.camera_id
            ? ctx.supabaseAdmin
                .from('cameras')
                .select('organisation_id')
                .eq('id', targetEvent.camera_id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ])
        const userOrg = callerProfile?.organisation_id ?? null
        const eventOrg = targetCam?.organisation_id ?? null
        if (!userOrg || !eventOrg || userOrg !== eventOrg) {
          return Response.json({ error: 'Forbidden: cross-organisation incident review denied' }, { status: 403 })
        }
      }

      const now = new Date().toISOString()
      const { data: incident, error: incidentError } = await ctx.supabase
        .from('incidents')
        .insert({
          risk_event_id: body.risk_event_id,
          reviewer_id: ctx.userClaims.id,
          review_status: body.review_status,
          review_notes: notes,
          reviewed_at: now,
        })
        .select()
        .single()

      if (incidentError) {
        return Response.json({ error: 'Unable to record incident review' }, { status: 400 })
      }

      const { data: updatedRows, error: eventUpdateError } = await ctx.supabase
        .from('risk_events')
        .update({ review_status: body.review_status })
        .eq('id', body.risk_event_id)
        .select('id')

      if (eventUpdateError || !updatedRows || updatedRows.length === 0) {
        console.error('risk_events status update failed', eventUpdateError?.code ?? 'NO_ROW_UPDATED')
        return Response.json(
          { error: 'Incident recorded but failed to update risk event status', incident },
          { status: 500 },
        )
      }

      const { error: auditError } = await ctx.supabaseAdmin.from('audit_logs').insert({
        actor_id: ctx.userClaims.id,
        action: 'INCIDENT_REVIEWED',
        resource_type: 'risk_event',
        resource_id: body.risk_event_id,
        metadata: {
          review_status: body.review_status,
          incident_id: incident.id,
        },
      })

      if (auditError) {
        console.error('audit_logs insert failed', auditError.code)
      }

      return Response.json(
        {
          incident,
          review_status: body.review_status,
          audit_logged: !auditError,
          transactional: false,
        },
        { status: 201 },
      )
    },
  ),
}
