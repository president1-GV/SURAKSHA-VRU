import { fromSupabaseUrl, withSupabase } from 'npm:@supabase/server@1'

const REVIEW_ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'ANALYST'])
const VALID_STATUSES = new Set(['OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface ReviewPayload {
  risk_event_id: string
  review_status: string
  review_notes?: string
}

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''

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

      let body: ReviewPayload
      try {
        body = (await req.json()) as ReviewPayload
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }

      if (!body || typeof body.risk_event_id !== 'string' || !UUID_RE.test(body.risk_event_id)) {
        return Response.json({ error: 'Valid UUID risk_event_id is required' }, { status: 400 })
      }

      if (!VALID_STATUSES.has(body.review_status)) {
        return Response.json({ error: 'Valid review_status is required' }, { status: 400 })
      }

      const notes = typeof body.review_notes === 'string' ? body.review_notes.trim().slice(0, 2000) || null : null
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

      // Enforce least privilege using the caller's RLS-scoped Supabase client
      const { error: eventUpdateError } = await ctx.supabase
        .from('risk_events')
        .update({ review_status: body.review_status })
        .eq('id', body.risk_event_id)

      if (eventUpdateError) {
        console.error('risk_events status update failed', eventUpdateError.code)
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
        },
        { status: 201 },
      )
    },
  ),
}
