"""Deep AI video pipeline:
  1. Extract keyframes at fixed interval (default 2s, capped at 6 frames).
  2. Run the image AI pipeline on each keyframe.
  3. Extract the audio track with ffmpeg, then run faster-whisper on it.

Emits granular log entries at every step so the frontend can show a
real-time activity stream while the (slow) video pipeline runs.
"""
from __future__ import annotations

import os
import tempfile
from typing import Any, Callable

import cv2

from ..config import settings
from . import ai_image, ai_audio


def extract_keyframes(path: str) -> list[tuple[float, str]]:
    """Return [(timestamp_sec, temp_image_path), ...] for sampled keyframes."""
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return []

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration = total_frames / fps if fps > 0 else 0.0

    interval = max(settings.video_keyframe_interval_sec, 0.5)
    max_kf = max(settings.video_max_keyframes, 1)

    timestamps: list[float] = []
    t = interval / 2
    while t < duration and len(timestamps) < max_kf:
        timestamps.append(round(t, 3))
        t += interval

    if not timestamps and duration > 0:
        timestamps = [round(duration / 2, 3)]

    results: list[tuple[float, str]] = []
    for ts in timestamps:
        frame_no = int(ts * fps)
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_no)
        ok, frame = cap.read()
        if not ok or frame is None:
            continue
        fd, tmp_path = tempfile.mkstemp(suffix=".png", prefix="keyframe_")
        os.close(fd)
        cv2.imwrite(tmp_path, frame)
        results.append((ts, tmp_path))

    cap.release()
    return results


def extract_audio_track(video_path: str, out_dir: str) -> str | None:
    """Use ffmpeg-python to demux the audio track to a 16kHz mono WAV."""
    import ffmpeg
    out_path = os.path.join(out_dir, "audio_track.wav")
    try:
        (
            ffmpeg
            .input(video_path)
            .output(out_path, ac=1, ar=16000, f="wav")
            .overwrite_output()
            .run(quiet=True)
        )
        if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
            return out_path
        return None
    except Exception:
        return None


def analyze_video(
    path: str,
    progress_cb=None,
    log_cb: Callable[[str, str, str], None] | None = None,
) -> dict[str, Any]:
    """Full video AI pipeline. `progress_cb(stage, pct)` and `log_cb(level, stage, msg)` are optional."""
    def log(level, stage, msg):
        if log_cb:
            log_cb(level, stage, msg)

    def _cb(stage, pct):
        if progress_cb:
            progress_cb(stage, pct)

    # --- 1) Keyframes ---
    log("info", "extracting_keyframes",
        f"Extracting up to {settings.video_max_keyframes} keyframes "
        f"(every {settings.video_keyframe_interval_sec}s)…")
    _cb("extracting_keyframes", 5)
    keyframes = extract_keyframes(path)
    if keyframes:
        ts_list = ", ".join(f"{t}s" for t, _ in keyframes)
        log("success", "extracting_keyframes",
            f"Extracted {len(keyframes)} keyframes at: {ts_list}")
    else:
        log("warn", "extracting_keyframes", "No keyframes could be extracted")

    # --- 2) Per-keyframe image AI ---
    kf_results: list[dict[str, Any]] = []
    for i, (ts, img_path) in enumerate(keyframes):
        log("info", "analyzing_keyframes",
            f"Analyzing keyframe {i + 1}/{len(keyframes)} @ {ts}s…")
        _cb(f"keyframe {i + 1}/{len(keyframes)}", 15 + int(60 * i / max(len(keyframes), 1)))
        try:
            # Use a scoped logger that rewrites the stage to "analyzing_keyframes"
            ai = ai_image.analyze_image(img_path, log_cb=log_cb)
        except Exception as e:
            log("error", "analyzing_keyframes", f"Keyframe {i + 1} failed: {e}")
            ai = {"error": f"keyframe analysis failed: {e}"}
        finally:
            try:
                os.remove(img_path)
            except OSError:
                pass

        kf_results.append({
            "timestamp_sec": ts,
            "caption": ai.get("caption"),
            "objects": ai.get("objects", []),
            "text": ai.get("text"),
            "dominant_colors": ai.get("dominant_colors", []),
        })
        log("success", "analyzing_keyframes", f"Keyframe {i + 1} done")

    # --- 3) Audio track extraction + transcription ---
    _cb("extracting_audio", 80)
    log("info", "extracting_audio", "Demuxing audio track with ffmpeg…")
    transcript_data: dict[str, Any] = {}
    with tempfile.TemporaryDirectory() as tmp:
        audio_path = extract_audio_track(path, tmp)
        if audio_path:
            log("success", "extracting_audio", f"Audio track extracted ({os.path.getsize(audio_path):,} bytes)")
            transcript_data = ai_audio.transcribe_audio(audio_path, log_cb=log_cb)
        else:
            log("warn", "extracting_audio", "No audio track found in this video")
            transcript_data = {"transcript": None, "note": "no audio track found"}

    _cb("composing_report", 95)
    log("info", "composing_report", "Composing final video report…")
    return {
        "keyframes": kf_results,
        "transcript": transcript_data.get("transcript"),
        "language": transcript_data.get("language"),
        "duration_sec": transcript_data.get("duration_sec"),
        "segments": transcript_data.get("segments", []),
    }
