"""FastAPI application entrypoint.

Models are loaded ONCE at startup (via lifespan) and cached on a mounted
Railway volume so redeploys don't re-download weights.
"""
from __future__ import annotations

import contextlib
import logging
import threading
import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import analyze, status, stream

log = logging.getLogger("uma")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    """Load all heavy models once at startup.

    Done synchronously so the first /analyze request isn't slow. If a model
    fails to load we log the error but keep the server up — fast metadata
    extraction still works and the user gets a clear error for the deep path.
    """
    log.info("Universal Media Analyzer starting up")
    log.info("Cache dir: %s", settings.cache_dir)
    log.info("Model cache dir: %s", settings.model_cache_dir)

    # Warm image models
    try:
        from .services import ai_image
        log.info("Loading image models (BLIP-base, YOLOv8n, EasyOCR)…")
        ai_image.ensure_loaded()
        log.info("Image models loaded.")
    except Exception as e:
        log.exception("Failed to preload image models: %s", e)

    # Warm whisper
    try:
        from .services import ai_audio
        log.info("Loading faster-whisper (%s)…", settings.whisper_model)
        ai_audio.ensure_loaded()
        log.info("Whisper loaded.")
    except Exception as e:
        log.exception("Failed to preload whisper: %s", e)

    # Start background prune thread (every 5 min)
    stop = threading.Event()

    def _prune_loop():
        from .services import jobs
        while not stop.wait(300):
            try:
                jobs.prune_jobs()
            except Exception:
                pass

    threading.Thread(target=_prune_loop, daemon=True).start()
    app.state._prune_stop = stop

    yield

    stop.set()
    log.info("Universal Media Analyzer shutting down")


app = FastAPI(
    title="Universal Media Analyzer API",
    version="1.0.0",
    description="Local-model media analysis: fast metadata + optional deep AI extraction (BLIP / YOLOv8n / EasyOCR / faster-whisper).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(analyze.router, prefix="/api")
app.include_router(status.router, prefix="/api")
app.include_router(stream.router, prefix="/api")


@app.get("/")
def root():
    return {
        "name": "Universal Media Analyzer API",
        "version": "1.1.0",
        "endpoints": ["/api/analyze", "/api/status/{job_id}", "/api/stream/{job_id}", "/docs"],
    }


@app.get("/health")
def health():
    return {"ok": True, "cache_dir": str(settings.cache_dir)}
