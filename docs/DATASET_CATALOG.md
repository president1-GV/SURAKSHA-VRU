# SURAKSHA-VRU Dataset Catalog (Verified Real Sources)

All datasets below are recorded research datasets or government statistics — **none** are live CCTV feeds.

| Dataset ID | Name | Institution | Source Status | Local Storage | Annotations | Notes |
|---|---|---|---|---|---|---|
| `IDD` | India Driving Dataset (Detection) | IIIT Hyderabad (`izzako/IDD_Detection_CPPE5` mirror) | **DOWNLOADED_SUBSET** | 2 Parquet shards (~950 MB raw; 1,100 extracted images) | Human-annotated boxes (`person`, `rider`, `motorcycle`, `autorickshaw`, `car`, `bus`, `truck`) | **1,049 unique valid images, 12,636 validated YOLO boxes** used for training/val/test (leakage-free). |
| `INDIAN_ROAD` | Indian Road Driving Dataset | ThirdEye Labs / `addu1209/indian-road-dataset` (CC BY 4.0) | **DOWNLOADED_SUBSET (QUARANTINED)** | 1 WebDataset TAR (~299 MB raw; 300 frames extracted) | Machine-generated BDD100K JSON (confidence ~0.65) | Official `thirdeyelabs/indian-road-dataset` is `gated:auto`. Visual QA found misaligned auto-labels on foliage/sky; **excluded from training** pending human re-annotation. |
| `MOTOR` | MOTOR Two-Wheeler Rider Dataset | IIIT Hyderabad CVIT (`Voxel51/motor_two_wheel_rider`) | **DOWNLOADED_SUBSET** | 4 MP4 clips (~7.7 MB raw) incl. `10_074.mp4` (1920×1080, 30 FPS, 10.0s) | Multi-view rider clips | Used for real ByteTrack video intelligence & trajectory replay demos. |
| `ITD` | Indian Traffic Dataset (ITD v1.2) | IIT Roorkee TSIM Lab | **PARTIAL_SAMPLE_REPO_DOWNLOADED** | Cloned repo + 3 static sample JPGs | Indo-HCM catalog | Full 9,200+ image dataset requires author research access request; no gating bypassed. |
| `MORTH_2024` | Road Accidents in India — 2024 | MoRTH, Govt. of India | **DOWNLOADED** | Official PDF (37.6 MB) | Aggregate national stats | Research justification & impact context only — **never** used as CV training images. |
| `EOT` | EyeonTraffic (EoT) | GitHub Research | **CODE_REPO_CLONED** | Cloned repository | Trajectory code | Reference intersection trajectory scripts preserved. |
| `SIDDI` | SIDDI Rural & Semi-Urban Dataset | IIIT Sri City EIDS Lab | **MANUAL_ACCESS_REQUIRED** | Not downloaded | Verify after access | Public Google Drive listing timed out / requires manual browser access. |

## Unified Object Class Architecture (`training/configs/class_mapping.yaml`)

`0: pedestrian` · `1: motorcycle` · `2: bicycle` · `3: auto_rickshaw` · `4: car` · `5: bus` · `6: truck` · `7: two_wheeler_rider`

- Scooters are merged into `motorcycle` because IDD Detection does not annotate scooters separately.
- `rider` is kept separate as `two_wheeler_rider` (class 7) matching IDD human annotations.
- `traffic sign`, `traffic light`, `animal`, and `vehicle fallback` are intentionally excluded from the VRU collision-risk taxonomy.
