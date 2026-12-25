# SURAKSHA-VRU Dataset Download & Access Guide

## One-Command Automation

### Windows PowerShell
```powershell
.\scripts\run.ps1 discover
.\scripts\run.ps1 download
.\scripts\run.ps1 verify
.\scripts\run.ps1 extract
.\scripts\run.ps1 prepare
```

### Linux / macOS (GNU Make)
```bash
make dataset-discover
make dataset-download
make dataset-validate
make dataset-extract
make dataset-prepare
```

## Datasets Requiring Manual Registration / Browser Access (Not Bypassed)

1. **ITD v1.2 (IIT Roorkee full 9,200+ images)**
   - Visit https://github.com/tsim-iitr/ITD-Indian-traffic-dataset and https://teg-iitr.github.io/ITD-Indian-traffic-dataset/.
   - Submit the official academic/research access form.
   - Place approved downloads into `datasets/raw/ITD/`.
2. **Official `thirdeyelabs/indian-road-dataset` (gated:auto on Hugging Face)**
   - Create a Hugging Face account, visit https://huggingface.co/datasets/thirdeyelabs/indian-road-dataset, accept the CC BY 4.0 terms, and authenticate via `hf auth login`.
   - Note: Even after downloading, visually QA machine-generated annotations before training.
3. **Official IDD Portal (Full 40K+ & specialized subsets)**
   - Register at https://idd.insaan.iiit.ac.in/ (or https://indiadrivingdata.org/) for IDD Segmentation, IDD Temporal, IDD-AW, IDD-2WD, and IDD-CRS.
4. **SIDDI (IIIT Sri City EIDS Lab)**
   - Open https://drive.google.com/drive/folders/1roseEnOTW7dPQ_dtyIUZb5bVYuCyiRKW?usp=sharing in a browser.
   - Confirm research usage terms and place permitted videos under `datasets/raw/SIDDI/videos/`.

## Safety & Integrity Guarantees
- Downloads support HTTP `Range` resume, retries, disk-space checks, and SHA-256 verification.
- Archive extraction (`scripts/datasets/extract_archives.py`) blocks ZipSlip / path-traversal entries.
- Raw datasets, `.parquet`, `.tar`, `.mp4`, and `.pt` checkpoints are excluded from Git tracking via `.gitignore`.
