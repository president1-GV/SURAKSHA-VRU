# SURAKSHA-VRU Step 3 — Live Camera Worker Launcher (Webcam 0 or Authorized RTSP)
param(
  [string]$Source = "0",
  [string]$Weights = "models\trained\suraksha_vru_yolov8n_50ep_gpu.pt",
  [int]$MaxFrames = 120,
  [switch]$PushSupabase
)

$ErrorActionPreference = "Stop"
if (!(Test-Path $Weights)) {
  $Weights = "models\trained\suraksha_vru_yolov8n.pt"
}
$py = if (Test-Path ".venv-gpu\Scripts\python.exe") { ".venv-gpu\Scripts\python.exe" } else { "python" }
$argsList = @("cv-engine/worker.py", "--source", $Source, "--weights", $Weights, "--allow-local", "--max-frames", $MaxFrames)
if ($PushSupabase) { $argsList += "--push-supabase" }
Write-Host "Starting SURAKSHA-VRU Live Worker: $py $($argsList -join ' ')" -ForegroundColor Cyan
& $py @argsList
