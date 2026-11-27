"""Deep AI audio pipeline: faster-whisper transcription."""
from __future__ import annotations

from typing import Any, Callable

from ..config import settings


_whisper_model = None


def ensure_loaded() -> None:
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel
        _whisper_model = WhisperModel(
            settings.whisper_model,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
            download_root=str(settings.whisper_cache_dir),
        )


def transcribe_audio(
    path: str,
    log_cb: Callable[[str, str, str], None] | None = None,
) -> dict[str, Any]:
    def log(level, stage, msg):
        if log_cb:
            log_cb(level, stage, msg)

    log("info", "loading_whisper",
        f"Loading faster-whisper ({settings.whisper_model}, {settings.whisper_compute_type})…")
    ensure_loaded()
    log("success", "loading_whisper", "Whisper model ready")

    log("info", "transcribing", "Starting transcription (VAD-filtered)…")
    try:
        segments, info = _whisper_model.transcribe(
            path,
            beam_size=5,
            vad_filter=True,
            language=None,
        )
        seg_list = []
        full_text_parts = []
        for s in segments:
            seg_list.append({
                "start": round(s.start, 3),
                "end": round(s.end, 3),
                "text": s.text.strip(),
            })
            full_text_parts.append(s.text.strip())

        lang = info.language if hasattr(info, "language") else None
        lang_prob = round(float(getattr(info, "language_probability", 0.0)), 3)
        duration = round(float(getattr(info, "duration", 0.0)), 3) or None
        duration_vad = round(float(getattr(info, "duration_after_vad", 0.0)), 3) or None

        log("success", "transcribing",
            f"Detected language: {lang} ({int(lang_prob * 100)}% confidence)")
        log("info", "transcribing",
            f"Audio duration: {duration}s · after VAD: {duration_vad}s · {len(seg_list)} segments")

        transcript = " ".join(full_text_parts).strip() or None
        if transcript:
            preview = transcript[:100]
            log("success", "transcribing",
                f"Transcript preview: \"{preview}{'…' if len(transcript) > 100 else ''}\"")
        else:
            log("warn", "transcribing", "No speech detected in audio")

        return {
            "transcript": transcript,
            "language": lang,
            "language_probability": lang_prob,
            "duration_sec": duration,
            "duration_after_vad_sec": duration_vad,
            "segments": seg_list,
        }
    except Exception as e:
        log("error", "transcribing", f"Whisper failed: {e}")
        return {"transcript": None, "error": f"whisper failed: {e}"}
