FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Create non-root runtime user
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

# Install core API + OpenCV headless + Eclipse SUMO/TraCI for live simulation worker
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir "numpy>=1.26.0" "opencv-python-headless>=4.10.0" \
    "eclipse-sumo>=1.20.0,<2.0.0" "traci>=1.20.0,<2.0.0" "sumolib>=1.20.0,<2.0.0" \
    && python -c "import subprocess, sumolib, traci; b = sumolib.checkBinary('sumo'); print('SUMO_BIN_OK', b); print(subprocess.check_output([b, '--version'], text=True).splitlines()[0])"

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
