export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'SAFETY_OFFICER'
  | 'OPERATOR'
  | 'ANALYST'
  | 'VIEWER'

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN'
export type ProcessingMode = 'REAL' | 'SIMULATED' | 'DEMO'
export type CalibrationStatus = 'CALIBRATED' | 'PARTIAL' | 'UNCALIBRATED_IMAGE_SPACE'
export type ReviewStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'CONFIRMED_NEAR_MISS'
  | 'FALSE_POSITIVE'
  | 'DISMISSED'
  | 'CLOSED'

export interface ProfileRow {
  id: string
  full_name: string | null
  email: string
  role: UserRole
  account_status: string
  created_at: string
  updated_at: string
}

export interface CameraRow {
  id: string
  camera_name: string
  location_name: string
  latitude: number | null
  longitude: number | null
  camera_status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'MAINTENANCE' | 'UNVERIFIED'
  calibration_status: CalibrationStatus
  configuration: Record<string, unknown>
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface VideoSourceRow {
  id: string
  camera_id: string | null
  source_type: 'UPLOAD' | 'CONTROLLED_TEST' | 'LIVE_STREAM' | 'SIMULATED'
  storage_path: string | null
  original_filename: string | null
  mime_type: string | null
  file_size_bytes: number | null
  processing_status: 'PENDING' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  duration_s: number | null
  frame_rate: number | null
  created_by: string | null
  created_at: string
}

export interface ProcessingJobRow {
  id: string
  source_id: string
  job_status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  model_version: string | null
  threshold_version: string | null
  started_at: string | null
  completed_at: string | null
  error_message: string | null
  created_at: string
}

export interface RiskEventRow {
  id: string
  source_id: string | null
  camera_id: string | null
  event_type: string
  involved_track_ids: string[]
  object_classes: string[]
  risk_level: RiskLevel
  risk_score: number | null
  ttc_seconds: number | null
  pet_seconds: number | null
  confidence: number
  calibration_status: CalibrationStatus
  processing_mode: ProcessingMode
  explanation: {
    threshold_version?: string
    summary?: string
    evidence?: string[]
    limitations?: string[]
    system_state?: string
    ttc_details?: {
      current_distance_m?: number | null
      min_projected_distance_m?: number | null
      closing_speed_mps?: number | null
      paths_converge?: boolean
    }
  }
  recommended_action: string | null
  evidence_reference: string | null
  event_timestamp: string
  review_status: ReviewStatus
  created_at: string
}

export interface AlertRow {
  id: string
  risk_event_id: string
  device_id: string | null
  alert_type: 'LED' | 'BUZZER' | 'VOICE' | 'DASHBOARD' | 'REMOTE'
  delivery_status: 'PENDING' | 'QUEUED' | 'SENT' | 'ACKNOWLEDGED' | 'FAILED' | 'EXPIRED'
  acknowledgement_status: 'UNACKNOWLEDGED' | 'ACKNOWLEDGED' | 'TIMED_OUT' | 'NOT_APPLICABLE'
  failure_reason: string | null
  sent_at: string | null
  acknowledged_at: string | null
  created_at: string
}

export interface DeviceRow {
  id: string
  device_name: string
  device_type: 'LED_BEACON' | 'BUZZER' | 'VOICE_UNIT' | 'EDGE_NODE' | 'CAMERA_UNIT'
  device_status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'DISCONNECTED' | 'FAULT'
  camera_id: string | null
  location: string | null
  last_seen_at: string | null
  created_at: string
}

export interface IncidentRow {
  id: string
  risk_event_id: string
  reviewer_id: string | null
  review_status: ReviewStatus
  review_notes: string | null
  reviewed_at: string | null
  created_at: string
}

export interface AuditLogRow {
  id: string
  actor_id: string | null
  action: string
  resource_type: string
  resource_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface LocationRiskSummaryRow {
  camera_id: string
  camera_name: string
  location_name: string
  latitude: number | null
  longitude: number | null
  calibration_status: CalibrationStatus
  real_event_count: number
  real_high_risk_count: number
  demo_event_count: number
  latest_event_at: string | null
}
