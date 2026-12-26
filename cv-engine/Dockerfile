FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Create non-root runtime user
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

# Install runtime shared libraries required by eclipse-sumo wheel binaries on slim Debian
RUN apt-get update && apt-get install -y --no-install-recommends \
    libx11-6 libxext6 libxrender1 libxcursor1 libxfixes3 libxft2 libxi6 libxrandr2 \
    libsm6 libice6 libgl1 libglu1-mesa libglib2.0-0 libfontconfig1 libfreetype6 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install core API + OpenCV headless + Eclipse SUMO/TraCI for live simulation worker
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir "numpy>=1.26.0" "opencv-python-headless>=4.10.0" \
    "eclipse-sumo>=1.20.0,<2.0.0" "traci>=1.20.0,<2.0.0" "sumolib>=1.20.0,<2.0.0" \
    && python -c "import subprocess, sumolib, traci; b = sumolib.checkBinary('sumo'); print('SUMO_BIN_OK', b); r = subprocess.run([b, '--version'], text=True, capture_output=True); print(r.stdout.splitlines()[0] if r.stdout else ''); (print(r.stderr) if r.returncode != 0 else None); (print(subprocess.run(['ldd', b], text=True, capture_output=True).stdout) if r.returncode != 0 else None); raise SystemExit(r.returncode)"

COPY api.py run_demo.py worker.py train_yolo.py ./
COPY cv_engine ./cv_engine
COPY simulation ./simulation
COPY evaluation ./evaluation
COPY datasets ./datasets

RUN chown -R appuser:appgroup /app
USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)" || exit 1

CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000"]
