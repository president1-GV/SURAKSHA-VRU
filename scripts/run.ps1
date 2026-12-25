# SURAKSHA-VRU Windows PowerShell Automation Runner
param(
  [Parameter(Position=0)]
  [ValidateSet("discover","download","extract","verify","prepare","train","evaluate","export","demo","test","build")]
  [string]$Task = "discover"
)

$ErrorActionPreference = "Stop"

switch ($Task) {
  "discover" { python scripts/datasets/discover_sources.py }
  "download" { python scripts/datasets/download_datasets.py --all --idd-train-shards 1 --idd-val-shards 1 --indian-road-shards 1 --motor-videos 3 }
  "extract"  { python scripts/datasets/extract_archives.py --idd-max-per-shard 400 --indian-road-max-frames 350 }
  "verify"   { python scripts/datasets/verify_checksums.py }
  "prepare"  { python scripts/datasets/build_dataset.py }
  "train"    { python training/train_detector.py --epochs 8 --imgsz 416 --batch 8 --max-train-images 240 --confirm-license }
  "evaluate" { python training/evaluate_detector.py --imgsz 416 --max-images 120 }
  "export"   { python training/export_model.py --format onnx --imgsz 416 }
  "demo"     { python ai_engine/inference/run_demo_visuals.py }
  "test"     { Push-Location cv-engine; python -m unittest discover -s tests -p "test_*.py" -v; Pop-Location }
  "build"    { Push-Location suraksha-app; npm run build; Pop-Location }
}
