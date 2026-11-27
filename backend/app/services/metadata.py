"""Fast metadata extractors — no AI, just container/codec-level info.

Each function takes a local file path and returns a JSON-serializable dict.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

# Image
from PIL import Image
import exifread

# Audio
import mutagen
from mutagen import File as MutagenFile

# Video
import ffmpeg


# ===================== IMAGE =====================

def extract_image_metadata(path: str) -> dict[str, Any]:
    """Pillow for dimensions/format/mode, exifread for EXIF tags."""
    out: dict[str, Any] = {}
    try:
        with Image.open(path) as img:
            out["format"] = img.format           # e.g. "JPEG"
            out["mode"] = img.mode                # e.g. "RGB"
            out["width"] = img.width
            out["height"] = img.height
            out["aspect_ratio"] = round(img.width / img.height, 4) if img.height else None
            # info dict often holds dpi, ICC profile presence, etc.
            info_keys = list(img.info.keys()) if img.info else []
            out["info_keys"] = info_keys
            if "dpi" in img.info:
                out["dpi"] = img.info["dpi"]
            if "icc_profile" in img.info:
                out["has_icc_profile"] = True
    except Exception as e:
        out["image_error"] = f"Pillow could not open: {e}"

    # EXIF (exifread is more thorough than Pillow for JPEG/TIFF)
    try:
        with open(path, "rb") as f:
            tags = exifread.process_file(f, details=False)
        if tags:
            # Filter to a useful subset (avoid dumping 100+ tags)
            interesting_prefixes = (
                "Image Make", "Image Model", "Image Software",
                "Image DateTime", "Image Orientation",
                "EXIF DateTimeOriginal", "EXIF DateTimeDigitized",
                "EXIF ExposureTime", "EXIF FNumber", "EXIF ISOSpeedRatings",
                "EXIF FocalLength", "EXIF LensModel", "EXIF ExifImageWidth",
                "EXIF ExifImageLength", "GPS GPSLatitude", "GPS GPSLongitude",
                "GPS GPSAltitude",
            )
            picked: dict[str, str] = {}
            for key, val in tags.items():
                if key.startswith(interesting_prefixes):
                    picked[key] = str(val)
            if picked:
                out["exif"] = picked
    except Exception as e:
        out["exif_error"] = f"exifread failed: {e}"

    return out


# ===================== AUDIO =====================

def extract_audio_metadata(path: str) -> dict[str, Any]:
    """mutagen covers mp3, flac, ogg, wav, m4a, ..."""
    out: dict[str, Any] = {}
    try:
        mf = MutagenFile(path)
        if mf is None:
            out["audio_error"] = "mutagen: unrecognized audio container"
            return out

        out["format"] = getattr(mf, "mime", None)
        if isinstance(out["format"], list):
            out["format"] = out["format"][0] if out["format"] else None

        info = getattr(mf, "info", None)
        if info is not None:
            out["duration_sec"] = round(float(getattr(info, "length", 0.0) or 0.0), 3) or None
            out["bitrate"] = getattr(info, "bitrate", None)  # bits/sec
            out["sample_rate"] = getattr(info, "sample_rate", None)
            out["channels"] = getattr(info, "channels", None)
            if hasattr(info, "bits_per_sample"):
                out["bits_per_sample"] = info.bits_per_sample

        # ID3 / Vorbis tags
        tags = {}
        if getattr(mf, "tags", None):
            for k, v in mf.tags.items():
                # Take first value if list-like
                if isinstance(v, list) and v:
                    tags[k] = str(v[0])
                else:
                    tags[k] = str(v)
        if tags:
            # Restrict to commonly useful tag keys to keep payload small.
            keep = (
                "TIT2", "TPE1", "TALB", "TYER", "TDRC", "TRCK", "TCON",
                "title", "artist", "album", "date", "tracknumber", "genre",
                "comment", "language", "composer", "performer",
            )
            picked = {k: v for k, v in tags.items()
                      if any(k.lower().startswith(c.lower()) for c in keep)}
            if picked:
                out["tags"] = picked
    except Exception as e:
        out["audio_error"] = f"mutagen failed: {e}"

    return out


# ===================== VIDEO =====================

def extract_video_metadata(path: str) -> dict[str, Any]:
    """ffprobe via ffmpeg-python."""
    out: dict[str, Any] = {}
    try:
        probe = ffmpeg.probe(path)
    except Exception as e:
        out["video_error"] = f"ffprobe failed: {e}"
        return out

    fmt = probe.get("format", {}) or {}
    streams = probe.get("streams", []) or []

    out["container"] = fmt.get("format_name")
    out["format_long_name"] = fmt.get("format_long_name")
    out["duration_sec"] = round(float(fmt.get("duration") or 0.0), 3) or None
    out["size_bytes"] = int(fmt.get("size") or 0) or None
    out["bit_rate"] = int(fmt.get("bit_rate") or 0) or None

    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    if v_stream:
        out["video"] = {
            "codec": v_stream.get("codec_name"),
            "codec_long_name": v_stream.get("codec_long_name"),
            "width": v_stream.get("width"),
            "height": v_stream.get("height"),
            "fps": _parse_fps(v_stream.get("r_frame_rate")),
            "avg_fps": _parse_fps(v_stream.get("avg_frame_rate")),
            "pix_fmt": v_stream.get("pix_fmt"),
            "profile": v_stream.get("profile"),
            "level": v_stream.get("level"),
            "duration_sec": round(float(v_stream.get("duration") or 0.0), 3) or None if v_stream.get("duration") else None,
            "bit_rate": int(v_stream.get("bit_rate") or 0) or None,
            "nb_frames": int(v_stream.get("nb_frames") or 0) or None,
        }

    if a_stream:
        out["audio"] = {
            "codec": a_stream.get("codec_name"),
            "codec_long_name": a_stream.get("codec_long_name"),
            "sample_rate": a_stream.get("sample_rate"),
            "channels": a_stream.get("channels"),
            "channel_layout": a_stream.get("channel_layout"),
            "bit_rate": int(a_stream.get("bit_rate") or 0) or None,
            "duration_sec": round(float(a_stream.get("duration") or 0.0), 3) or None if a_stream.get("duration") else None,
            "language": (a_stream.get("tags") or {}).get("language"),
        }

    return out


def _parse_fps(rate: str | None) -> float | None:
    """ffprobe returns fps as a fraction string like '30000/1001'."""
    if not rate or rate == "0/0":
        return None
    try:
        if "/" in rate:
            num, den = rate.split("/", 1)
            den_f = float(den)
            if den_f == 0:
                return None
            return round(float(num) / den_f, 3)
        return round(float(rate), 3)
    except Exception:
        return None
