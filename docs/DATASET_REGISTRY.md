# Indian Dataset Registry & Permission Guide — SURAKSHA-VRU

> **Important distinction:** A recorded research dataset collected from live traffic is **not** a live CCTV feed. Publicly visible camera footage does **not** grant permission to download, process, or train on it.

## Source Categories (Never Conflated)
`LIVE_CAMERA` · `AUTHORIZED_CCTV` · `RECORDED_VIDEO` · `RESEARCH_DATASET` · `SIMULATED`

## Cataloged Indian Datasets (`cv-engine/datasets/registry.json`)

| # | Dataset | Institution | Viewpoint | Primary Application | Status |
|---|---|---|---|---|---|
| 1 | [ITD v1.2](https://github.com/tsim-iitr/ITD-Indian-traffic-dataset) | IIT Roorkee (TSIM) | Roadside | Two-wheelers, pedestrians, mixed traffic, day/night | `CATALOGED_ONLY` |
| 2 | [IDD](https://indiadrivingdata.org/) | IIIT Hyderabad | Driving / ego | Indian road scenes, unstructured roads, adverse weather | `CATALOGED_ONLY` |
| 3 | [MOTOR](https://huggingface.co/datasets/Voxel51/motor_two_wheel_rider) | IIIT-H (CVIT) / Voxel51 | Multiview rider | Two-wheeler rider behaviour & manoeuvres | `CATALOGED_ONLY` |
| 4 | [SIDDI](https://iiits.ac.in/research/research-groups/edge-intelligence-and-distributed-systems-eids-lab/) | IIIT Sri City (EIDS) | Rural / semi-urban | Rural & semi-urban Indian roads ([Drive folder](https://drive.google.com/drive/folders/1roseEnOTW7dPQ_dtyIUZb5bVYuCyiRKW?usp=sharing)) | `CATALOGED_ONLY` |
| 5 | [INDRA](https://roadcross-assistant.github.io/Website/dataset.html) | RoadCross Research | Crossing video | Pedestrian road-crossing behaviour | `CATALOGED_ONLY` |
| 6 | [EyeonTraffic](https://github.com/NaveenKumar-1311/EoT-EyeonTraffic) | GitHub Research | Aerial / intersection | Indian intersection trajectories & lane-less tracking | `CATALOGED_ONLY` |
| 7 | [TrafficCAM](https://pmc.ncbi.nlm.nih.gov/articles/PMC7619726/) | PMC Research | Stationary camera | Scene segmentation & road-region identification | `CATALOGED_ONLY` |
| 8 | [IDS-JODHA](https://shaaashvat.github.io/ids-jodha/) | Research Page | Urban / multimodal | Dense Indian traffic & rainy conditions | `CATALOGED_ONLY` |
| 9 | [Pune Traffic Count](https://data.mendeley.com/datasets/xnf2k6n288/1) | Mendeley Data | Tabular counts | Historical traffic-flow analytics (**NO video**) | `CATALOGED_ONLY` |

## Leakage-Free Preparation Script
```bash
cd cv-engine
python datasets/prepare_dataset.py --images /path/to/images --labels /path/to/labels --output manifest.json
```
Checks SHA-256 duplicates, zero-byte files, missing labels, and enforces scene-prefix grouping so adjacent frames from the same video never leak between `train`, `val`, and `test`.

## Authorized Live Footage Permission Checklist
Before connecting any external camera stream, obtain written confirmation covering:
1. Source owner & official access mechanism
2. Permission to **view**, **process with AI**, **store short evidence clips**, and **train/fine-tune models**
3. Retention period & face/plate blurring requirements
4. No facial recognition, ANPR, or automated challans
5. Safety review before activating any physical warning device
