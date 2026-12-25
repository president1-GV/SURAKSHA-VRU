# SURAKSHA-VRU One-Command Automation (GNU Make)
.PHONY: dataset-discover dataset-download dataset-extract dataset-validate dataset-prepare train evaluate export-model demo-visuals inference test dev

dataset-discover:
	python scripts/datasets/discover_sources.py

dataset-download:
	python scripts/datasets/download_datasets.py --all --idd-train-shards 1 --idd-val-shards 1 --indian-road-shards 1 --motor-videos 3

dataset-extract:
	python scripts/datasets/extract_archives.py --idd-max-per-shard 400 --indian-road-max-frames 350

dataset-validate:
	python scripts/datasets/verify_checksums.py

dataset-prepare:
	python scripts/datasets/build_dataset.py

train:
	python training/train_detector.py --epochs 8 --imgsz 416 --batch 8 --max-train-images 240 --confirm-license

evaluate:
	python training/evaluate_detector.py --imgsz 416 --max-images 120

export-model:
	python training/export_model.py --format onnx --imgsz 416

demo-visuals:
	python ai_engine/inference/run_demo_visuals.py

inference:
	python cv-engine/api.py

test:
	cd cv-engine && python -m unittest discover -s tests -p "test_*.py" -v

dev:
	cd suraksha-app && npm run dev
