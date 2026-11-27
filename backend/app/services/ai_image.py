"""Deep AI image pipeline: BLIP caption + YOLOv8n detection + EasyOCR text + k-means colors.

All models are loaded once at startup via `ensure_loaded()` and reused.
`analyze_image(path, log_cb)` emits structured log entries so the frontend
can show a real-time activity stream.
"""
from __future__ import annotations

from typing import Any, Callable

import numpy as np
from PIL import Image
from sklearn.cluster import KMeans

from ..config import settings


# Lazy-loaded singletons
_blip_processor = None
_blip_model = None
_yolo = None
_easyocr = None


def ensure_loaded() -> None:
    """Idempotently load all image models. Safe to call from any thread."""
    global _blip_processor, _blip_model, _yolo, _easyocr

    if _blip_processor is None:
        from transformers import BlipProcessor, BlipForConditionalGeneration
        _blip_processor = BlipProcessor.from_pretrained(
            settings.blip_model, cache_dir=str(settings.model_cache_dir)
        )
        _blip_model = BlipForConditionalGeneration.from_pretrained(
            settings.blip_model, cache_dir=str(settings.model_cache_dir)
        )
        _blip_model.eval()

    if _yolo is None:
        from ultralytics import YOLO
        weights_path = settings.model_cache_dir / settings.yolo_model
        if weights_path.exists():
            _yolo = YOLO(str(weights_path))
        else:
            _yolo = YOLO(settings.yolo_model)
            import shutil, os
            default_path = os.path.expanduser(f"~/.config/Ultralytics/{settings.yolo_model}")
            if os.path.exists(default_path) and not weights_path.exists():
                shutil.copy(default_path, weights_path)

    if _easyocr is None:
        import easyocr
        _easyocr = easyocr.Reader(
            ["en"],
            gpu=False,
            model_storage_directory=str(settings.model_cache_dir / "easyocr"),
            download_enabled=True,
        )


# ---------- individual extractors ----------

def caption_image(pil_img: Image.Image) -> str | None:
    ensure_loaded()
    try:
        import torch
        inputs = _blip_processor(images=pil_img.convert("RGB"), return_tensors="pt")
        with torch.no_grad():
            out = _blip_model.generate(**inputs, max_new_tokens=50)
        return _blip_processor.decode(out[0], skip_special_tokens=True).strip()
    except Exception as e:
        return f"[caption error: {e}]"


def detect_objects(pil_img: Image.Image, conf_threshold: float = 0.35) -> list[dict[str, Any]]:
    ensure_loaded()
    try:
        arr = np.array(pil_img.convert("RGB"))
        results = _yolo(arr, verbose=False)
        objs: list[dict[str, Any]] = []
        for r in results:
            for box in r.boxes:
                conf = float(box.conf[0])
                if conf < conf_threshold:
                    continue
                cls_id = int(box.cls[0])
                label = _yolo.names.get(cls_id, str(cls_id))
                xyxy = box.xyxy[0].tolist()
                objs.append({
                    "label": label,
                    "confidence": round(conf, 3),
                    "bbox": [round(v, 1) for v in xyxy],
                })
        return objs
    except Exception as e:
        return [{"error": f"YOLO failed: {e}"}]


def read_text(pil_img: Image.Image) -> str | None:
    ensure_loaded()
    try:
        arr = np.array(pil_img.convert("RGB"))
        lines = _easyocr.readtext(arr, detail=0, paragraph=True)
        if not lines:
            return None
        return "\n".join(lines).strip() or None
    except Exception as e:
        return f"[ocr error: {e}]"


def dominant_colors(pil_img: Image.Image, k: int = 5) -> list[dict[str, Any]]:
    """k-means on a downscaled RGB version of the image."""
    try:
        small = pil_img.convert("RGB").resize((100, 100), Image.BILINEAR)
        arr = np.array(small).reshape(-1, 3).astype(np.float32)
        km = KMeans(n_clusters=k, n_init=4, random_state=42)
        km.fit(arr)
        counts = np.bincount(km.labels_)
        total = counts.sum() or 1
        order = np.argsort(-counts)
        out = []
        for idx in order:
            center = km.cluster_centers_[idx]
            r, g, b = int(round(center[0])), int(round(center[1])), int(round(center[2]))
            hex_str = f"#{r:02x}{g:02x}{b:02x}"
            out.append({
                "hex": hex_str,
                "rgb": [r, g, b],
                "proportion": round(int(counts[idx]) / total, 4),
            })
        return out
    except Exception as e:
        return [{"error": f"k-means failed: {e}"}]


# ---------- full image AI pipeline ----------

def analyze_image(
    path: str,
    log_cb: Callable[[str, str, str], None] | None = None,
) -> dict[str, Any]:
    """Run all 4 extractors on the image at `path`."""
    def log(level, stage, msg):
        if log_cb:
            log_cb(level, stage, msg)

    log("info", "loading_blip", "Loading BLIP-base model…")
    ensure_loaded()
    log("success", "loading_blip", "BLIP-base ready")

    with Image.open(path) as img:
        pil_img = img.convert("RGB")

        log("info", "captioning", "Generating caption with BLIP-base…")
        caption = caption_image(pil_img)
        log("success", "captioning", f"Caption: \"{caption}\"")

        log("info", "detecting_objects", "Running YOLOv8n object detection…")
        objects = detect_objects(pil_img)
        if objects and not objects[0].get("error"):
            label_counts: dict[str, int] = {}
            for o in objects:
                label_counts[o.get("label", "?")] = label_counts.get(o.get("label", "?"), 0) + 1
            summary = ", ".join(f"{n}× {l}" for l, n in label_counts.items())
            log("success", "detecting_objects", f"Detected {len(objects)} object(s): {summary}")
        else:
            log("warn", "detecting_objects", "No objects detected above confidence threshold")

        log("info", "reading_text", "Running EasyOCR for text extraction…")
        text = read_text(pil_img)
        if text and not text.startswith("[ocr"):
            preview = text.replace("\n", " ")[:80]
            log("success", "reading_text", f"Found text: \"{preview}{'…' if len(text) > 80 else ''}\"")
        else:
            log("info", "reading_text", "No text found in image")

        log("info", "extracting_colors", "Computing dominant colors via k-means…")
        colors = dominant_colors(pil_img)
        if colors and not colors[0].get("error"):
            swatches = "  ".join(c["hex"] for c in colors[:5])
            log("success", "extracting_colors", f"Palette: {swatches}")

    return {
        "caption": caption,
        "objects": objects,
        "text": text,
        "dominant_colors": colors,
    }
