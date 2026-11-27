"""POST /api/analyze — accept upload, detect type, run fast metadata,
optionally kick off deep analysis as a background job.

Emits structured log entries throughout the pipeline so the SSE stream
(`/api/stream/{job_id}`) can show real-time progress to the frontend.
"""
from __future__ import annotations

import os
import tempfile
import uuid

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..config import settings
from ..models import AnalyzeResponse
from ..services import file_type, jobs, metadata as md

router = APIRouter()


def _save_upload(upload: UploadFile, log) -> str:
    """Persist the uploaded file to disk and return its path."""
    suffix = os.path.splitext(upload.filename or "")[1] or ""
    fd, tmp_path = tempfile.mkstemp(
        suffix=suffix,
        prefix="upload_",
        dir=str(settings.upload_dir),
    )
    os.close(fd)
    total = 0
    max_bytes = settings.max_upload_mb * 1024 * 1024
    try:
        with open(tmp_path, "wb") as f:
            while True:
                chunk = upload.file.read(1024 * 1024)  # 1 MB
                if not chunk:
                    break
                total += len(chunk)
                if total > max_bytes:
                    f.close()
                    os.remove(tmp_path)
                    raise HTTPException(413, f"Upload exceeds {settings.max_upload_mb} MB limit")
                f.write(chunk)
    finally:
        upload.file.close()
    log("info", "uploading", f"Saved {total:,} bytes to {tmp_path}")
    return tmp_path


def _fast_metadata(category: str, path: str, log) -> dict:
    log("info", "extracting_metadata", f"Extracting {category} metadata…")
    if category == "image":
        out = md.extract_image_metadata(path)
    elif category == "audio":
        out = md.extract_audio_metadata(path)
    elif category == "video":
        out = md.extract_video_metadata(path)
    else:
        out = {}

    # Emit a short summary so the live log shows what was found
    summary_bits: list[str] = []
    if category == "image":
        if out.get("width") and out.get("height"):
            summary_bits.append(f"{out['width']}×{out['height']}")
        if out.get("format"):
            summary_bits.append(out["format"])
        if out.get("mode"):
            summary_bits.append(out["mode"])
        if out.get("exif"):
            summary_bits.append(f"{len(out['exif'])} EXIF tags")
    elif category == "audio":
        if out.get("duration_sec"):
            summary_bits.append(f"{out['duration_sec']}s")
        if out.get("sample_rate"):
            summary_bits.append(f"{out['sample_rate']} Hz")
        if out.get("channels"):
            summary_bits.append(f"{out['channels']}ch")
    elif category == "video":
        if out.get("duration_sec"):
            summary_bits.append(f"{out['duration_sec']}s")
        v = out.get("video") or {}
        if v.get("width") and v.get("height"):
            summary_bits.append(f"{v['width']}×{v['height']}")
        if v.get("fps"):
            summary_bits.append(f"{v['fps']} fps")
        if v.get("codec"):
            summary_bits.append(f"H{v['codec'][-1] if v['codec'].startswith('h') else v['codec']}")
    log("success", "extracting_metadata",
        " · ".join(summary_bits) if summary_bits else "metadata extracted")
    return out


def _run_deep(category: str, path: str, log):
    """Return a callable that takes a job_id and runs the deep AI pipeline."""

    def _fn(job_id: str):
        if category == "image":
            from ..services import ai_image
            log("info", "loading_models", "Warming BLIP-base + YOLOv8n + EasyOCR…")
            return ai_image.analyze_image(path, log_cb=log)
        if category == "audio":
            from ..services import ai_audio
            log("info", "loading_models", f"Loading faster-whisper ({settings.whisper_model}, {settings.whisper_compute_type})…")
            return ai_audio.transcribe_audio(path, log_cb=log)
        if category == "video":
            from ..services import ai_video

            def _progress(stage, pct):
                jobs.update_job(job_id, progress=pct)

            return ai_video.analyze_video(path, progress_cb=_progress, log_cb=log)
        raise HTTPException(400, f"Deep analysis not supported for category '{category}'")

    return _fn


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(...),
    deep_analysis: bool = Form(False),
):
    job_id = uuid.uuid4().hex[:16]

    # Create a placeholder job immediately so the SSE stream can connect
    # before we even save the upload. This makes the UI feel instant.
    job = jobs.create_job(
        file_type="unknown",
        deep_analysis=deep_analysis,
        fast_metadata={},
        file_path="",
    )
    # Use the job's id (not the placeholder above) for everything subsequent.
    job_id = job.job_id
    log = jobs.make_logger(job_id)

    log("info", "queued", f"Received upload request — filename: {file.filename or '(unknown)'}")

    # 1) Save
    saved_path = _save_upload(file, log)

    # 2) Detect via magic bytes
    log("info", "detecting_type", "Reading magic bytes…")
    ft = file_type.detect_file_type(saved_path)
    if not ft.is_known:
        log("error", "detecting_type", f"Unsupported file type — mime: {ft.mime}")
        os.remove(saved_path)
        jobs.update_job(job_id, status="failed", error=f"Unsupported file type: {ft.mime}",
                        stage="failed", completed_at=__import__("time").time())
        raise HTTPException(415, f"Unsupported file type. Detected mime: {ft.mime}")
    log("success", "detecting_type", f"Detected {ft.category} · {ft.format} ({ft.mime})")

    jobs.update_job(job_id, file_type=ft.category, file_path=saved_path)

    # 3) Fast metadata (always)
    fast = _fast_metadata(ft.category, saved_path, log)
    fast_with_file = {
        **fast,
        "_file": {"name": file.filename, "mime": ft.mime, "format": ft.format},
    }
    jobs.update_job(job_id, fast_metadata=fast_with_file)

    if not deep_analysis:
        # Synchronous response — no deep job, just return metadata.
        try:
            os.remove(saved_path)
        except OSError:
            pass
        jobs.update_job(job_id, status="completed", progress=100, stage="completed",
                        completed_at=__import__("time").time())
        log("success", "completed", "Metadata-only analysis complete")
        return AnalyzeResponse(
            job_id=job_id,
            status="completed",
            file_type=ft.category,
            deep_analysis=False,
            fast_metadata=fast_with_file,
            report={
                "file": {"name": file.filename, "mime": ft.mime, "format": ft.format},
                "metadata": fast,
                "ai": {},
            },
        )

    # 4) Deep analysis → background job
    jobs.run_in_thread(job_id, _run_deep(ft.category, saved_path, log))

    return AnalyzeResponse(
        job_id=job_id,
        status="queued",
        file_type=ft.category,
        deep_analysis=True,
        fast_metadata=fast_with_file,
    )
