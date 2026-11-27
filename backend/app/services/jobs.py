"""In-memory background job store with live log streaming support.

We don't use Celery/Redis — Railway persistent processes are fine for a
single-worker CPU-bound pipeline. Jobs live in process memory and are
pruned after `settings.job_ttl_sec`.

Each job carries a `logs` list of structured log entries that the SSE
endpoint (`/api/stream/{job_id}`) replays and streams to the frontend in
real time.
"""
from __future__ import annotations

import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable

from ..config import settings


@dataclass
class Job:
    job_id: str
    status: str = "queued"   # queued | running | completed | failed
    file_type: str = "unknown"
    deep_analysis: bool = False
    fast_metadata: dict[str, Any] = field(default_factory=dict)
    ai: dict[str, Any] = field(default_factory=dict)
    progress: int = 0
    stage: str = ""
    error: str | None = None
    started_at: float | None = None
    completed_at: float | None = None
    # Source file path is kept on the job so the worker can read it.
    file_path: str | None = None
    # Structured log entries: [{ ts, level, stage, msg }]
    # Capped at MAX_LOG_LINES (older entries dropped FIFO).
    logs: list[dict[str, Any]] = field(default_factory=list)


MAX_LOG_LINES = 500


# Thread-safe in-memory store
_lock = threading.RLock()
_jobs: dict[str, Job] = {}


def create_job(file_type: str, deep_analysis: bool, fast_metadata: dict[str, Any], file_path: str) -> Job:
    jid = uuid.uuid4().hex[:16]
    job = Job(
        job_id=jid,
        file_type=file_type,
        deep_analysis=deep_analysis,
        fast_metadata=fast_metadata,
        file_path=file_path,
        started_at=time.time(),
    )
    with _lock:
        _jobs[jid] = job
    return job


def get_job(job_id: str) -> Job | None:
    with _lock:
        return _jobs.get(job_id)


def snapshot_logs(job_id: str, since: int = 0) -> list[dict[str, Any]]:
    """Return log entries with index >= `since`. Safe to call from asyncio loop."""
    with _lock:
        j = _jobs.get(job_id)
        if not j:
            return []
        return list(j.logs[since:])


def log_count(job_id: str) -> int:
    with _lock:
        j = _jobs.get(job_id)
        return len(j.logs) if j else 0


def add_log(job_id: str, level: str, stage: str, msg: str) -> None:
    """Append a structured log entry to the job's log buffer.

    `level`: info | success | warn | error
    `stage`: a short machine-readable stage key (e.g. "captioning")
    `msg`:   human-readable detail
    """
    entry = {
        "ts": time.time(),
        "level": level,
        "stage": stage,
        "msg": msg,
    }
    with _lock:
        j = _jobs.get(job_id)
        if not j:
            return
        j.logs.append(entry)
        if len(j.logs) > MAX_LOG_LINES:
            # Drop oldest 20% to amortize the shift cost
            j.logs = j.logs[MAX_LOG_LINES // 5:]
        # Also update the job's current stage + progress hint
        j.stage = stage


def update_job(job_id: str, **fields) -> None:
    with _lock:
        j = _jobs.get(job_id)
        if not j:
            return
        for k, v in fields.items():
            setattr(j, k, v)


def prune_jobs() -> None:
    """Drop finished jobs older than TTL. Called periodically."""
    now = time.time()
    with _lock:
        stale = [
            jid for jid, j in _jobs.items()
            if j.status in ("completed", "failed")
            and j.completed_at
            and (now - j.completed_at) > settings.job_ttl_sec
        ]
        for jid in stale:
            j = _jobs.pop(jid, None)
            if j and j.file_path:
                try:
                    import os
                    os.remove(j.file_path)
                except OSError:
                    pass


def run_in_thread(job_id: str, fn: Callable[[Job], dict[str, Any]]) -> threading.Thread:
    """Run `fn(job)` in a background thread. `fn` should return the AI dict.

    `fn` receives a `log_cb` via the job — actually, callers should use
    `jobs.add_log(job_id, ...)` directly. We expose a convenience wrapper
    `make_logger(job_id)` below.
    """
    def _runner():
        update_job(job_id, status="running", stage="starting", progress=1)
        add_log(job_id, "info", "starting", "Job picked up by worker thread")
        try:
            ai = fn(job_id)
            update_job(
                job_id,
                status="completed",
                ai=ai,
                progress=100,
                stage="completed",
                completed_at=time.time(),
            )
            add_log(job_id, "success", "completed", "Analysis complete — report composed")
        except Exception as e:
            update_job(
                job_id,
                status="failed",
                error=str(e),
                stage="failed",
                completed_at=time.time(),
            )
            add_log(job_id, "error", "failed", f"Job failed: {e}")
        finally:
            # Best-effort cleanup of the uploaded source file.
            job = get_job(job_id)
            if job and job.file_path:
                try:
                    import os
                    if os.path.exists(job.file_path):
                        os.remove(job.file_path)
                except OSError:
                    pass

    t = threading.Thread(target=_runner, daemon=True)
    t.start()
    return t


def make_logger(job_id: str) -> Callable[[str, str, str], None]:
    """Return a closure that logs to a specific job."""
    def _log(level: str, stage: str, msg: str) -> None:
        add_log(job_id, level, stage, msg)
    return _log
