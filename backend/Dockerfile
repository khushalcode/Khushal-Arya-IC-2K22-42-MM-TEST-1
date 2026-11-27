# ============================================================
# Universal Media Analyzer — Backend
# Optimized for Railway (persistent process, CPU inference)
# ============================================================

FROM python:3.11-slim-bookworm AS base

# ---- System deps required by image / audio / video pipelines ----
# - ffmpeg: ffprobe + audio extraction
# - libgl1, libglib2.0-0: opencv-python-headless runtime
# - libsndfile1: mutagen / audio decoding fallback
# - libsm6, libxext6, libxrender1: legacy cv2 deps
RUN apt-get update && apt-get install -y --no-install-recommends \
        ffmpeg \
        libgl1 \
        libglib2.0-0 \
        libsndfile1 \
        libsm6 \
        libxext6 \
        libxrender1 \
        ca-certificates \
        curl \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/data/models \
    TRANSFORMERS_CACHE=/data/models \
    ULTRALYTICS_CONFIG_DIR=/data/ultralytics

WORKDIR /app

# ---- Install Python deps first (better layer caching) ----
# Split torch (huge) from the rest so a requirements change doesn't
# re-download PyTorch.
COPY requirements.txt .
RUN pip install --no-cache-dir torch==2.5.1+cpu torchvision==0.20.1+cpu \
        --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir -r requirements.txt

# ---- App code ----
COPY ./app ./app

# Railway injects $PORT. Default to 8000 for local runs.
ENV PORT=8000
EXPOSE 8000

# ---- Pre-download model weights at build time ----
# This makes cold starts fast AND bakes weights into the image, so even
# without a volume mount the app can serve requests immediately.
# (When a volume IS mounted at /data, weights will be re-used / re-cached
# there on first run.)
RUN mkdir -p /data/models /data/whisper /data/uploads /tmp/uma-uploads && \
    python -c "from app.services import ai_image; ai_image.ensure_loaded()" && \
    python -c "from app.services import ai_audio; ai_audio.ensure_loaded()"

# ---- Start command ----
# `--workers 1` because we run heavy CPU inference in-process and rely on
# the in-memory job store. Scale horizontally by adding more Railway
# replicas instead of more uvicorn workers.
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1
