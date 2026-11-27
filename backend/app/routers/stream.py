"""GET /api/stream/{job_id} — Server-Sent Events stream of live job logs.

Replays existing logs, then streams new entries as the background pipeline
emits them. Closes when the job reaches a terminal state (completed/failed).

Frontend consumes this with EventSource — no polling needed.
"""
from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from ..services import jobs

router = APIRouter()


@router.get("/stream/{job_id}")
async def stream_logs(job_id: str):
    job = jobs.get_job(job_id)
    if not job:
        raise HTTPException(404, f"Unknown job_id: {job_id}")

    async def event_generator():
        cursor = 0
        try:
            # 1) Replay any logs that already exist (in case the client
            #    connects after the job has started).
            existing = jobs.snapshot_logs(job_id, since=0)
            for entry in existing:
                yield _sse(entry)
                cursor += 1

            # 2) Stream new logs as they arrive, until the job terminates.
            while True:
                job = jobs.get_job(job_id)
                if not job:
                    yield _sse({"type": "final", "status": "missing"})
                    break

                # Drain any new logs
                new = jobs.snapshot_logs(job_id, since=cursor)
                for entry in new:
                    yield _sse(entry)
                    cursor += 1

                # Terminal state? Send a final status event and close.
                if job.status in ("completed", "failed"):
                    yield _sse({
                        "type": "final",
                        "status": job.status,
                        "progress": job.progress,
                        "stage": job.stage,
                        "error": job.error,
                    })
                    break

                # Also emit periodic status pings so the frontend can update
                # its progress bar even if no new log line has arrived.
                yield _sse({
                    "type": "status",
                    "status": job.status,
                    "progress": job.progress,
                    "stage": job.stage,
                })

                # Wait a bit before polling again. 250ms gives a responsive
                # feel without burning CPU.
                await asyncio.sleep(0.25)
        except asyncio.CancelledError:
            # Client disconnected — stop quietly.
            return

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # disable nginx buffering (Railway proxy)
        },
    )


def _sse(data: dict) -> str:
    return f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
