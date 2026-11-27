"""GET /api/status/{job_id} — polling endpoint for background jobs."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import StatusResponse
from ..services import jobs

router = APIRouter()


@router.get("/status/{job_id}", response_model=StatusResponse)
async def get_status(job_id: str):
    job = jobs.get_job(job_id)
    if not job:
        raise HTTPException(404, f"Unknown job_id: {job_id}")

    # Compose the unified report when complete
    report = None
    if job.status in ("completed", "failed"):
        file_meta = job.fast_metadata.pop("_file", None) if isinstance(job.fast_metadata, dict) else None
        # Re-add for future calls if we popped it
        if file_meta is not None and isinstance(job.fast_metadata, dict):
            job.fast_metadata["_file"] = file_meta

        report = {
            "file": file_meta or {},
            "metadata": {k: v for k, v in (job.fast_metadata or {}).items() if k != "_file"},
            "ai": job.ai or {},
        }

    return StatusResponse(
        job_id=job.job_id,
        status=job.status,
        file_type=job.file_type,
        deep_analysis=job.deep_analysis,
        fast_metadata={k: v for k, v in (job.fast_metadata or {}).items() if k != "_file"},
        ai=job.ai or None,
        report=report,
        progress=job.progress or None,
        stage=job.stage or None,
        error=job.error,
        started_at=job.started_at,
        completed_at=job.completed_at,
    )
