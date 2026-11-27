"""Application configuration loaded from environment variables."""
from __future__ import annotations

import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Where to mount the persistent Railway volume. Model weights are cached
    # here so they survive redeploys and don't have to be re-downloaded
    # on every cold start.
    cache_dir: Path = Path(os.environ.get("CACHE_DIR", "/data"))

    # Where uploaded files are temporarily stored while a job is running.
    upload_dir: Path = Path(os.environ.get("UPLOAD_DIR", "/tmp/uma-uploads"))

    # CORS — set NEXT_PUBLIC_API_BASE_URL's origin on Vercel, e.g.
    # https://universal-media-analyzer.vercel.app
    cors_origins: str = "*"

    # Model size tunables (sized for ~2GB CPU Railway plans).
    blip_model: str = "Salesforce/blip-image-captioning-base"
    yolo_model: str = "yolov8n.pt"
    whisper_model: str = "base"   # faster-whisper: tiny|base|small|medium
    whisper_device: str = "cpu"   # faster-whisper supports cpu|cuda
    whisper_compute_type: str = "int8"  # int8 is fastest on CPU

    # Video keyframe sampling — keep small to fit CPU/memory budget.
    video_max_keyframes: int = 6
    video_keyframe_interval_sec: float = 2.0

    # Job TTL — finished jobs are pruned after this many seconds.
    job_ttl_sec: int = 3600

    # Max upload size (50 MB by default).
    max_upload_mb: int = 50

    @property
    def model_cache_dir(self) -> Path:
        """Subdirectory inside cache_dir used for HuggingFace / ultralytics weights."""
        p = self.cache_dir / "models"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def whisper_cache_dir(self) -> Path:
        """Subdirectory inside cache_dir used for faster-whisper CT2 models."""
        p = self.cache_dir / "whisper"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
settings.upload_dir.mkdir(parents=True, exist_ok=True)
