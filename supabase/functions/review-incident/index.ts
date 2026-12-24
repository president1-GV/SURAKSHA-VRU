import { fromSupabaseUrl, withSupabase } from 'npm:@supabase/server@1'

const REVIEW_ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'SAFETY_OFFICER', 'ANALYST'])
const VALID_STATUSES = new Set(['OPEN', 'UNDER_REVIEW', 'CONFIRMED_NEAR_MISS', 'FALSE_POSITIVE', 'DISMISSED', 'CLOSED'])

interface ReviewPayload {
  risk_event_id: string
  review_status: string
  review_notes?: string
}

export default {
  fetch: withSupabase(
    {
      auth: 'user',
      issuer: fromSupabaseUrl(Deno.env.get('SUPABASE_URL')!),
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

      if (!body?.risk_event_id || !VALID_STATUSES.has(body.review_status)) {
        return Response.json({ error: 'Valid risk_event_id and review_status are required' }, { status: 400 })
      }

      const notes = typeof body.review_notes === 'string' ? body.review_notes.slice(0, 2000) : null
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
        return Response.json({ error: incidentError.message }, { status: 400 })
      }

      const { error: eventUpdateError } = await ctx.supabaseAdmin
        .from('risk_events')
        .update({ review_status: body.review_status })
        .eq('id', body.risk_event_id)

      if (eventUpdateError) {
        return Response.json({ error: eventUpdateError.message }, { status: 500 })
      }

      await ctx.supabaseAdmin.from('audit_logs').insert({
        actor_id: ctx.userClaims.id,
        action: 'INCIDENT_REVIEWED',
        resource_type: 'risk_event',
        resource_id: body.risk_event_id,
        metadata: {
          review_status: body.review_status,
          incident_id: incident.id,
        },
      })

      return Response.json({ incident, review_status: body.review_status }, { status: 201 })
    },
  ),
}
