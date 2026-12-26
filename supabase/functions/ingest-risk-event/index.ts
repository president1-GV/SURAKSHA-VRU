import { withSupabase } from 'npm:@supabase/server@1'

const VALID_RISK_LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH', 'UNKNOWN'])
const VALID_MODES = new Set(['REAL', 'SIMULATED', 'DEMO'])
const VALID_CALIBRATION = new Set(['CALIBRATED', 'PARTIAL', 'UNCALIBRATED_IMAGE_SPACE'])
const VALID_ALERT_TYPES = new Set(['LED', 'BUZZER', 'VOICE', 'DASHBOARD', 'REMOTE'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BODY_BYTES = 64 * 1024
const MAX_ARRAY_ITEMS = 50
const MAX_EXPLANATION_BYTES = 16 * 1024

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

function isValidOptionalUuid(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && UUID_RE.test(value))
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_ARRAY_ITEMS &&
    value.every((item) => typeof item === 'string' && item.length <= 100)
  )
}

async function readJsonWithLimit(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; data: RiskEventPayload } | { ok: false; status: number; error: string }> {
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
    return { ok: true, data: JSON.parse(new TextDecoder('utf-8').decode(merged)) as RiskEventPayload }
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body' }
  }
}

export default {
  fetch: withSupabase({ auth: 'secret' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    }

    const parsedBody = await readJsonWithLimit(req, MAX_BODY_BYTES)
    if (!parsedBody.ok) {
      return Response.json({ error: parsedBody.error }, { status: parsedBody.status })
    }
    const body = parsedBody.data

    if (
      !body ||
      typeof body.event_type !== 'string' ||
      body.event_type.trim().length === 0 ||
      body.event_type.length > 100
    ) {
      return Response.json({ error: 'event_type is required (1-100 chars)' }, { status: 400 })
    }

    if (!isValidOptionalUuid(body.source_id) || !isValidOptionalUuid(body.camera_id) || !isValidOptionalUuid(body.device_id)) {
      return Response.json({ error: 'source_id, camera_id, and device_id must be valid UUIDs when provided' }, { status: 400 })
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

    const alertType = body.alert_type ?? 'DASHBOARD'
    if (!VALID_ALERT_TYPES.has(alertType)) {
      return Response.json({ error: 'Invalid alert_type' }, { status: 400 })
    }

    if (
      typeof body.confidence !== 'number' ||
      !Number.isFinite(body.confidence) ||
      body.confidence < 0 ||
      body.confidence > 1
    ) {
      return Response.json({ error: 'confidence must be a finite number between 0 and 1' }, { status: 400 })
    }

    if (
      body.risk_score !== null &&
      body.risk_score !== undefined &&
      (typeof body.risk_score !== 'number' || !Number.isFinite(body.risk_score) || body.risk_score < 0 || body.risk_score > 100)
    ) {
      return Response.json({ error: 'risk_score must be null or between 0 and 100' }, { status: 400 })
    }

    if (
      body.ttc_seconds !== null &&
      body.ttc_seconds !== undefined &&
      (typeof body.ttc_seconds !== 'number' || !Number.isFinite(body.ttc_seconds) || body.ttc_seconds < 0)
    ) {
      return Response.json({ error: 'ttc_seconds must be null or non-negative' }, { status: 400 })
    }

    if (
      body.pet_seconds !== null &&
      body.pet_seconds !== undefined &&
      (typeof body.pet_seconds !== 'number' || !Number.isFinite(body.pet_seconds) || body.pet_seconds < 0)
    ) {
      return Response.json({ error: 'pet_seconds must be null or non-negative' }, { status: 400 })
    }

    if (!isStringArray(body.involved_track_ids) || !isStringArray(body.object_classes)) {
      return Response.json({ error: 'involved_track_ids and object_classes must be arrays of strings' }, { status: 400 })
    }

    if (!body.explanation || typeof body.explanation !== 'object' || Array.isArray(body.explanation)) {
      return Response.json({ error: 'explanation object is required' }, { status: 400 })
    }

    if (new TextEncoder().encode(JSON.stringify(body.explanation)).length > MAX_EXPLANATION_BYTES) {
      return Response.json({ error: 'explanation exceeds 16 KB size limit' }, { status: 413 })
    }

    if (
      body.idempotency_key !== undefined &&
      body.idempotency_key !== null &&
      (typeof body.idempotency_key !== 'string' || body.idempotency_key.trim().length === 0 || body.idempotency_key.length > 200)
    ) {
      return Response.json({ error: 'idempotency_key must be a non-empty string (max 200 chars)' }, { status: 400 })
    }

    let eventTimestamp = new Date().toISOString()
    if (body.event_timestamp !== undefined && body.event_timestamp !== null) {
      const parsedTs = Date.parse(body.event_timestamp)
      if (typeof body.event_timestamp !== 'string' || Number.isNaN(parsedTs)) {
        return Response.json({ error: 'event_timestamp must be a valid ISO timestamp string' }, { status: 400 })
      }
      eventTimestamp = new Date(parsedTs).toISOString()
    }

    // Tenant ownership consistency check between camera_id and source_id/device_id
    let cameraOrgId: string | null = null
    if (body.camera_id) {
      const { data: cam, error: camErr } = await ctx.supabaseAdmin
        .from('cameras')
        .select('id, organisation_id')
        .eq('id', body.camera_id)
        .maybeSingle()
      if (camErr || !cam) {
        return Response.json({ error: 'Referenced camera_id does not exist' }, { status: 400 })
      }
      cameraOrgId = cam.organisation_id ?? null
    }

    if (body.source_id && body.camera_id) {
      const { data: src } = await ctx.supabaseAdmin
        .from('video_sources')
        .select('id, camera_id')
        .eq('id', body.source_id)
        .maybeSingle()
      if (src && src.camera_id && src.camera_id !== body.camera_id) {
        return Response.json({ error: 'source_id does not belong to specified camera_id' }, { status: 403 })
      }
    }

    if (body.device_id && body.camera_id && cameraOrgId) {
      const { data: dev } = await ctx.supabaseAdmin
        .from('alert_devices')
        .select('id, camera_id')
        .eq('id', body.device_id)
        .maybeSingle()
      if (dev && dev.camera_id && dev.camera_id !== body.camera_id) {
        const { data: devCam } = await ctx.supabaseAdmin
          .from('cameras')
          .select('organisation_id')
          .eq('id', dev.camera_id)
          .maybeSingle()
        if (devCam && devCam.organisation_id && devCam.organisation_id !== cameraOrgId) {
          return Response.json({ error: 'device_id belongs to a different organisation' }, { status: 403 })
        }
      }
    }

    const idempotencyKey = typeof body.idempotency_key === 'string' ? body.idempotency_key.trim() : null

    // Multi-tenant isolated idempotency check (never disclose another tenant's event!)
    if (idempotencyKey) {
      const { data: existing, error: lookupError } = await ctx.supabaseAdmin
        .from('risk_events')
        .select('id, risk_level, camera_id')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle()

      if (lookupError) {
        console.error('idempotency lookup failed', lookupError.code)
        return Response.json({ error: 'Failed to check idempotency key' }, { status: 500 })
      }
      if (existing) {
        if ((existing.camera_id ?? null) !== (body.camera_id ?? null)) {
          return Response.json({ error: 'Idempotency key conflict' }, { status: 409 })
        }
        return Response.json({ duplicate: true, event: { id: existing.id, risk_level: existing.risk_level } }, { status: 200 })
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
        recommended_action: typeof body.recommended_action === 'string' ? body.recommended_action.slice(0, 500) : null,
        event_timestamp: eventTimestamp,
        idempotency_key: idempotencyKey,
        review_status: 'OPEN',
      })
      .select()
      .single()

    if (insertError) {
      if (insertError.code === '23505' && idempotencyKey) {
        const { data: existing } = await ctx.supabaseAdmin
          .from('risk_events')
          .select('id, risk_level, camera_id')
          .eq('idempotency_key', idempotencyKey)
          .maybeSingle()
        if (existing) {
          if ((existing.camera_id ?? null) !== (body.camera_id ?? null)) {
            return Response.json({ error: 'Idempotency key conflict' }, { status: 409 })
          }
          return Response.json({ duplicate: true, event: { id: existing.id, risk_level: existing.risk_level } }, { status: 200 })
        }
      }
      if (insertError.code === '23503') {
        return Response.json({ error: 'Referenced source_id or camera_id does not exist' }, { status: 400 })
      }
      console.error('risk_events insert failed', insertError.code)
      return Response.json({ error: 'Failed to persist risk event' }, { status: 500 })
    }

    const suppressedByCooldown = body.explanation.suppressed_by_cooldown === true
    let alertRecord = null
    let alertCreated: boolean | null = null
    if (body.risk_level === 'HIGH' && !suppressedByCooldown) {
      const { data: alert, error: alertError } = await ctx.supabaseAdmin
        .from('alerts')
        .insert({
          risk_event_id: event.id,
          device_id: body.device_id ?? null,
          alert_type: alertType,
          delivery_status: 'PENDING',
          acknowledgement_status: 'UNACKNOWLEDGED',
        })
        .select()
        .single()

      if (alertError) {
        console.error('alerts insert failed', alertError.code)
        alertCreated = false
      } else {
        alertRecord = alert
        alertCreated = true
      }
    }

    return Response.json(
      {
        event,
        alert: alertRecord,
        alert_created: alertCreated,
        suppressed_by_cooldown: suppressedByCooldown,
      },
      { status: 201 },
    )
  }),
}
