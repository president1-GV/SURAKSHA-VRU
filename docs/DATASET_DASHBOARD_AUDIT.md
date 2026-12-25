# SURAKSHA-VRU Dataset Dashboard Audit

Inspected route: `/dashboard/datasets`

| Component | Before Upgrade | After Upgrade | Status |
|---|---|---|---|
| Overview KPIs | Static `CATALOGED_ONLY` text cards | Live computed counts from `pipeline_summary.json` (1,049 imgs, 12,636 boxes, 2,493.1 MB, SHA-256 verified) | Working and verified |
| Image Gallery | Missing (only 1 static 2×2 preview) | V7-style white-background filterable real Indian road thumbnail gallery (24 verified IDD + 4 quarantined `INDIAN_ROAD` samples) with class tags & workflow status sidebar | Working after export |
| Annotation Viewer & Editor | Missing | Interactive bounding-box viewer with class visibility toggles, zoom, Ground-Truth vs Fine-Tuned vs Baseline overlay, add/delete/reclass box editor, and YOLO/JSON export | Implementing |
| Video Gallery & Dataset Replay | Static table only | Real playable `MOTOR 10_074.mp4` Indian two-wheeler riding video + 4-panel ByteTrack output + interactive 4-stage trajectory/conflict prediction schematic | Implementing |
| Quality & Quarantine Report | Summary counts only | Dedicated tab showing `INDIAN_ROAD` noisy auto-label quarantine evidence + downloadable JSON/CSV rejection report | Implementing |
| Training Command Centre | Static `NOT CONFIGURED` cards | Tabbed `Overview \| Train \| Predict \| Export \| Deploy` & `Charts \| Console \| System` with real interactive SVG epoch curves from `results.csv` | Implementing |
| Inference Playground | Missing | Real image selector running fine-tuned vs baseline comparison (precomputed real outputs + live local FastAPI `/api/infer-image` support) | Implementing |
| Storage & Licenses | Missing | Dedicated tab showing raw/extracted/ready disk breakdown, `.gitignore` rules, SHA-256 checksums, and dataset licenses | Implementing |
| Download Manager | Links only | Real download lifecycle states with copyable CLI commands | Working and verified |
