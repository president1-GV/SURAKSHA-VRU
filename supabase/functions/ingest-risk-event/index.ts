import { withSupabase } from 'npm:@supabase/server@1'

const VALID_RISK_LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH', 'UNKNOWN'])
const VALID_MODES = new Set(['REAL', 'SIMULATED', 'DEMO'])
const VALID_CALIBRATION = new Set(['CALIBRATED', 'PARTIAL', 'UNCALIBRATED_IMAGE_SPACE'])

interface RiskEventPayload {
  source_id?: string | null
  camera_id?: string | null
  event_type: string
  involved_track_ids: string[]
  object_classes: string[]
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN'
  risk_score: number | null
  ttc_seconds?: number | null
  pet_seconds?: number | null
  confidence: number
  calibration_status: 'CALIBRATED' | 'PARTIAL' | 'UNCALIBRATED_IMAGE_SPACE'
  processing_mode: 'REAL' | 'SIMULATED' | 'DEMO'
  explanation: Record<string, unknown>
  recommended_action?: string | null
  event_timestamp?: string
  idempotency_key?: string
  device_id?: string | null
  alert_type?: 'LED' | 'BUZZER' | 'VOICE' | 'DASHBOARD' | 'REMOTE'
}

export default {
  fetch: withSupabase({ auth: 'secret' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    }

    let body: RiskEventPayload
    try {
      body = (await req.json()) as RiskEventPayload
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    if (
      !body ||
      typeof body.event_type !== 'string' ||
      body.event_type.trim().length === 0 ||
      body.event_type.length > 100
    ) {
      return Response.json({ error: 'event_type is required (1-100 chars)' }, { status: 400 })
    }

    if (!VALID_RISK_LEVELS.has(body.risk_level)) {
      return Response.json({ error: 'Invalid risk_level' }, { status: 400 })
    }

    if (!VALID_MODES.has(body.processing_mode)) {
      return Response.json({ error: 'Invalid processing_mode' }, { status: 400 })
    }

    if (!VALID_CALIBRATION.has(body.calibration_status)) {
      return Response.json({ error: 'Invalid calibration_status' }, { status: 400 })
    }

    if (typeof body.confidence !== 'number' || Number.isNaN(body.confidence) || body.confidence < 0 || body.confidence > 1) {
      return Response.json({ error: 'confidence must be a number between 0 and 1' }, { status: 400 })
    }

    if (
      body.risk_score !== null &&
      body.risk_score !== undefined &&
      (typeof body.risk_score !== 'number' || Number.isNaN(body.risk_score) || body.risk_score < 0 || body.risk_score > 100)
    ) {
      return Response.json({ error: 'risk_score must be null or between 0 and 100' }, { status: 400 })
    }

    if (
      body.ttc_seconds !== null &&
      body.ttc_seconds !== undefined &&
      (typeof body.ttc_seconds !== 'number' || Number.isNaN(body.ttc_seconds) || body.ttc_seconds < 0)
    ) {
      return Response.json({ error: 'ttc_seconds must be null or non-negative' }, { status: 400 })
    }

    if (
      body.pet_seconds !== null &&
      body.pet_seconds !== undefined &&
      (typeof body.pet_seconds !== 'number' || Number.isNaN(body.pet_seconds) || body.pet_seconds < 0)
    ) {
      return Response.json({ error: 'pet_seconds must be null or non-negative' }, { status: 400 })
    }

    if (!Array.isArray(body.involved_track_ids) || !Array.isArray(body.object_classes)) {
      return Response.json({ error: 'involved_track_ids and object_classes must be arrays' }, { status: 400 })
    }

    if (!body.explanation || typeof body.explanation !== 'object') {
      return Response.json({ error: 'explanation object is required' }, { status: 400 })
    }

    // Idempotency guard against duplicate retries from CV pipeline
    if (body.idempotency_key) {
      const { data: existing, error: lookupError } = await ctx.supabaseAdmin
        .from('risk_events')
        .select('id, risk_level')
        .eq('idempotency_key', body.idempotency_key)
        .maybeSingle()

      if (lookupError) {
        return Response.json({ error: lookupError.message }, { status: 500 })
      }
      if (existing) {
        return Response.json({ duplicate: true, event: existing }, { status: 200 })
      }
    }

    const { data: event, error: insertError } = await ctx.supabaseAdmin
      .from('risk_events')
      .insert({
        source_id: body.source_id ?? null,
        camera_id: body.camera_id ?? null,
        event_type: body.event_type.trim(),
        involved_track_ids: body.involved_track_ids.slice(0, 20),
        object_classes: body.object_classes.slice(0, 20),
        risk_level: body.risk_level,
        risk_score: body.risk_score ?? null,
        ttc_seconds: body.ttc_seconds ?? null,
        pet_seconds: body.pet_seconds ?? null,
        confidence: body.confidence,
        calibration_status: body.calibration_status,
        processing_mode: body.processing_mode,
        explanation: body.explanation,
        recommended_action: body.recommended_action ?? null,
        event_timestamp: body.event_timestamp ?? new Date().toISOString(),
        idempotency_key: body.idempotency_key ?? null,
        review_status: 'OPEN',
      })
      .select()
      .single()

    if (insertError) {
      return Response.json({ error: insertError.message }, { status: 500 })
    }

    // Create a truthful PENDING alert record for HIGH risk events — never mark SENT/ACKNOWLEDGED without device confirmation
    let alertRecord = null
    if (body.risk_level === 'HIGH') {
      const { data: alert, error: alertError } = await ctx.supabaseAdmin
        .from('alerts')
        .insert({
          risk_event_id: event.id,
          device_id: body.device_id ?? null,
          alert_type: body.alert_type ?? 'DASHBOARD',
          delivery_status: 'PENDING',
          acknowledgement_status: 'UNACKNOWLEDGED',
        })
        .select()
        .single()

      if (!alertError) {
        alertRecord = alert
      }
    }

    return Response.json({ event, alert: alertRecord }, { status: 201 })
  }),
}
