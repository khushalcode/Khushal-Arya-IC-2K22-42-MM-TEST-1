"""Pydantic models for the normalized analysis report returned by /analyze and /status."""
from __future__ import annotations

from typing import Any, Optional
from pydantic import BaseModel, Field


# ---- Top-level request / response ----

class AnalyzeResponse(BaseModel):
    job_id: str
    status: str  # queued | running | completed | failed
    file_type: str  # image | audio | video | unknown
    deep_analysis: bool
    fast_metadata: dict[str, Any] = Field(default_factory=dict)
    # When deep_analysis=False and the job is synchronous, `report` holds the
    # full result. For deep jobs, poll /status/{job_id} and read `report`
    # once status == "completed".
    report: Optional[dict[str, Any]] = None
    error: Optional[str] = None


class StatusResponse(BaseModel):
    job_id: str
    status: str
    file_type: str
    deep_analysis: bool
    fast_metadata: dict[str, Any] = Field(default_factory=dict)
    ai: Optional[dict[str, Any]] = None
    report: Optional[dict[str, Any]] = None
    progress: Optional[int] = None  # 0-100
    stage: Optional[str] = None     # human-readable current step
    error: Optional[str] = None
    started_at: Optional[float] = None
    completed_at: Optional[float] = None


# ---- AI field shapes (used inside report["ai"]) ----

class ImageAI(BaseModel):
    caption: Optional[str] = None
    objects: list[dict[str, Any]] = Field(default_factory=list)  # [{label, confidence, bbox:[x,y,w,h]}]
    text: Optional[str] = None
    dominant_colors: list[dict[str, Any]] = Field(default_factory=list)  # [{hex, rgb:[r,g,b], proportion:0..1}]


class AudioAI(BaseModel):
    transcript: Optional[str] = None
    language: Optional[str] = None
    duration_sec: Optional[float] = None
    segments: list[dict[str, Any]] = Field(default_factory=list)


class VideoAI(BaseModel):
    keyframes: list[dict[str, Any]] = Field(default_factory=list)
    # each keyframe: {timestamp_sec, caption, objects, text, dominant_colors}
    transcript: Optional[str] = None
    language: Optional[str] = None
