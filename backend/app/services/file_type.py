"""Detect file type from magic bytes (not file extension).

Returns one of: image, audio, video, unknown — plus the detected mime type
and a more specific format tag (jpeg/png/mp3/wav/mp4/webm/mkv/mov/...).
"""
from __future__ import annotations

from dataclasses import dataclass

# (magic-bytes-prefix, mime, format-tag, category)
# Magic bytes are matched in order; first match wins.
_SIGNATURES: list[tuple[bytes, str, str, str]] = [
    # ---- Images ----
    (b"\xff\xd8\xff", "image/jpeg", "jpeg", "image"),
    (b"\x89PNG\r\n\x1a\n", "image/png", "png", "image"),
    (b"GIF87a", "image/gif", "gif", "image"),
    (b"GIF89a", "image/gif", "gif", "image"),
    (b"RIFF", "image/webp", "webp", "image"),  # need to verify WEBP after RIFF
    (b"BM", "image/bmp", "bmp", "image"),
    (b"II*\x00", "image/tiff", "tiff", "image"),
    (b"MM\x00*", "image/tiff", "tiff", "image"),
    (b"8BPS", "image/vnd.adobe.photoshop", "psd", "image"),

    # ---- Audio ----
    (b"ID3", "audio/mpeg", "mp3", "audio"),
    (b"\xff\xfb", "audio/mpeg", "mp3", "audio"),
    (b"\xff\xf3", "audio/mpeg", "mp3", "audio"),
    (b"\xff\xfa", "audio/mpeg", "mp3", "audio"),
    (b"OggS", "audio/ogg", "ogg", "audio"),
    (b"RIFF....WAVE", "audio/wav", "wav", "audio"),  # handled specially below
    (b"fLaC", "audio/flac", "flac", "audio"),
    (b"FORM", "audio/x-aiff", "aiff", "audio"),

    # ---- Video ----
    (b"\x1a\x45\xdf\xa3", "video/x-matroska", "mkv", "video"),  # also webm
    (b"\x00\x00\x00\x1cftypisom", "video/mp4", "mp4", "video"),
    (b"\x00\x00\x00\x18ftypisom", "video/mp4", "mp4", "video"),
    (b"\x00\x00\x00\x1cftypmp42", "video/mp4", "mp4", "video"),
    (b"\x00\x00\x00\x18ftypmp42", "video/mp4", "mp4", "video"),
    (b"\x00\x00\x00\x1cftypM4V ", "video/x-m4v", "m4v", "video"),
    (b"\x00\x00\x01\x00", "video/avi", "avi", "video"),  # not bulletproof
    (b"RIFF....AVI ", "video/x-msvideo", "avi", "video"),  # handled specially
    (b"\x00\x00\x00\x1cftypqt  ", "video/quicktime", "mov", "video"),
    (b"\x00\x00\x00\x18ftypqt  ", "video/quicktime", "mov", "video"),
]


@dataclass
class FileType:
    category: str  # image | audio | video | unknown
    mime: str
    format: str    # jpeg | png | mp3 | wav | mp4 | ...

    @property
    def is_known(self) -> bool:
        return self.category != "unknown"


def detect_file_type(path: str) -> FileType:
    """Read first 32 bytes and match against known signatures."""
    try:
        with open(path, "rb") as f:
            head = f.read(32)
    except OSError:
        return FileType("unknown", "application/octet-stream", "unknown")

    if not head:
        return FileType("unknown", "application/octet-stream", "unknown")

    # RIFF-based formats need deeper inspection (WebP / WAV / AVI).
    if head.startswith(b"RIFF") and len(head) >= 12:
        fourcc = head[8:12]
        if fourcc == b"WEBP":
            return FileType("image", "image/webp", "webp")
        if fourcc == b"WAVE":
            return FileType("audio", "audio/wav", "wav")
        if fourcc == b"AVI ":
            return FileType("video", "video/x-msvideo", "avi")

    # EBML-based (MKV vs WebM) — both start with 0x1A 0x45 0xDF 0xA3.
    # We default to matroska; ffprobe will give the precise container later.
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        # Peek the EBML DocType for finer-grained labeling
        if b"BETA" in head or b"webm" in head[:32].lower():
            return FileType("video", "video/webm", "webm")
        return FileType("video", "video/x-matroska", "mkv")

    # MP4 family — look for "ftyp" marker in bytes 4-7.
    if len(head) >= 12 and head[4:8] == b"ftyp":
        brand = head[8:12].decode("ascii", errors="ignore")
        if brand.startswith("qt"):
            return FileType("video", "video/quicktime", "mov")
        if brand.startswith("M4V") or brand.startswith("M4A"):
            return FileType("video", "video/x-m4v", "m4v")
        return FileType("video", "video/mp4", "mp4")

    # Generic signature list
    for sig, mime, fmt, category in _SIGNATURES:
        # Skip patterns that contain "." (wildcards) — those are handled above.
        if b"." in sig:
            continue
        if head.startswith(sig):
            return FileType(category, mime, fmt)

    return FileType("unknown", "application/octet-stream", "unknown")
