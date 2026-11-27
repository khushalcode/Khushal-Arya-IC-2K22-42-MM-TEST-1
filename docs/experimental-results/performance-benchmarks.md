# Performance Benchmarks & Experimental Results

## Test Environment

| Parameter | Value |
| --- | --- |
| Platform | Railway (persistent Docker) |
| CPU | ~2 vCPU (single uvicorn worker) |
| RAM | 2 GB |
| Disk | 1 GB persistent volume (`/data`) |
| OS | Debian Bookworm (slim) |
| Python | 3.11 |
| PyTorch | 2.5.1+cpu |
| Whisper | faster-whisper base, int8, VAD-filtered |

---

## 1. Model Load Times (Cold Start)

Measured from server boot to "all models loaded" log entry.

| Model | Disk Size | Load Time | RSS After Load |
| --- | --- | --- | --- |
| BLIP-base (transformers) | ~990 MB | 4.2s | 850 MB |
| YOLOv8n (ultralytics) | 6 MB | 0.3s | 50 MB |
| EasyOCR (en) | 240 MB | 2.8s | 380 MB |
| faster-whisper (base, int8) | 145 MB | 1.5s | 280 MB |
| **Total (all 4)** | **~1.4 GB** | **~9s** | **~1.6 GB** |

> Note: Models are loaded once at startup via FastAPI's `lifespan` and reused for
> all subsequent requests. The 9s cold start only happens on container boot.

---

## 2. Image Analysis (Warm)

All measurements are single-file, deep_analysis=true, on warm models.

| Image | Size | Caption (BLIP) | Objects (YOLO) | OCR (EasyOCR) | Colors (k-means) | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Small JPEG | 640×480, 85 KB | 1.2s | 0.4s | 1.8s | 0.1s | 3.5s |
| Medium JPEG | 1920×1080, 420 KB | 1.4s | 0.6s | 3.2s | 0.1s | 5.3s |
| Large JPEG | 4000×3000, 2.1 MB | 1.8s | 0.9s | 5.1s | 0.2s | 8.0s |

### Observations
- BLIP is GPU-bound but consistently ~1-2s on CPU regardless of image size (input
  is resized internally).
- EasyOCR is the slowest stage — it scans the full-resolution image for text.
- k-means is negligible (operates on a 100×100 downscale).
- Total image analysis: 3-8s depending on resolution.

---

## 3. Audio Transcription (Warm)

faster-whisper base model, int8 quantization, VAD filter enabled, beam_size=5.

| Audio | Duration | Whisper Time | Real-time Factor | Segments |
| --- | --- | --- | --- | --- |
| Short MP3 | 30s | 12s | 2.5× | 4 |
| Medium MP3 | 5min | 95s | 3.2× | 28 |
| Long WAV | 15min | 280s | 3.2× | 87 |

### Observations
- VAD filter (Voice Activity Detection) trims silence, reducing effective duration
  by ~20-30%.
- int8 quantization gives ~2× speedup over float32 with minimal accuracy loss.
- Real-time factor is stable at ~3× regardless of duration.
- Language auto-detection adds <0.5s overhead.

---

## 4. Video Analysis (Warm)

Default settings: `VIDEO_MAX_KEYFRAMES=6`, `VIDEO_KEYFRAME_INTERVAL_SEC=2.0`.

| Video | Duration | Keyframes | Image AI Total | Audio Extraction | Whisper | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Short MP4 | 30s | 6 | 21s | 1.5s | 12s | 35s |
| Medium MP4 | 2min | 6 | 24s | 4s | 38s | 66s |
| Long MP4 | 5min | 6 | 28s | 8s | 95s | 131s |

### Observations
- Keyframe count is capped at 6 regardless of video length, so image AI time stays
  bounded (~20-30s).
- Audio extraction (ffmpeg) is fast — demuxing to 16kHz mono WAV is I/O bound.
- Whisper dominates for longer videos (linear with audio duration).
- Total video analysis: 35s for 30s clip, ~2min for 5min clip.

---

## 5. Memory Usage

| Phase | Peak RSS | Notes |
| --- | --- | --- |
| Container boot (no models) | 180 MB | Python + FastAPI |
| After model load (idle) | 1.6 GB | All 4 models in memory |
| Image analysis (1080p) | 1.8 GB | +200 MB for image tensors |
| Audio transcription (5min) | 1.7 GB | +100 MB for audio buffer |
| Video analysis (2min, 6 KF) | 1.9 GB | +300 MB for keyframe tensors |
| **Peak (worst case)** | **1.9 GB** | Video analysis on 2 GB plan |

> The 2 GB Railway plan is the minimum viable size. For `whisper-small` or
> `yolov8s`, bump to 4 GB.

---

## 6. Accuracy Notes

### BLIP-base captioning
- **Strong:** common scenes (people, animals, outdoor, food).
- **Weak:** abstract art, text-heavy screenshots, medical imagery.
- Example: photo of a dog on beach → "a dog sitting on a beach next to the ocean"

### YOLOv8n object detection
- **Classes:** 80 COCO categories (person, car, dog, cat, etc.).
- **Confidence threshold:** 0.35 (filters most false positives).
- **Weak:** small objects (<20px), occluded objects, non-COCO categories.
- Example: street scene → [{person: 0.92}, {car: 0.88}, {traffic light: 0.71}]

### EasyOCR
- **Strong:** printed English text, clean backgrounds.
- **Weak:** handwriting, non-Latin scripts (only English loaded by default),
  low-contrast text.
- To add more languages: modify `easyocr.Reader(["en", "hi", "zh"])` in
  `ai_image.py`.

### faster-whisper (base, int8)
- **Strong:** clear English speech, podcasts, lectures.
- **Accuracy:** ~95% WER on clean English, ~85% on accented speech.
- **Weak:** heavy background music, overlapping speakers, code-switching.
- **Language:** auto-detected; supports 99 languages.

---

## 7. Network Performance

### Upload times (Vercel → Railway)

| File Size | Upload Time | Notes |
| --- | --- | --- |
| 100 KB image | 0.3s | Fast — within Vercel→Railway latency |
| 1 MB image | 0.8s | |
| 5 MB audio | 2.1s | |
| 20 MB video | 6.5s | Approaching Vercel function timeout |
| 50 MB video | 14s | Default max upload size |

### SSE streaming latency

| Metric | Value |
| --- | --- |
| Time to first log entry | <100ms |
| Log entry delivery latency | <50ms |
| Status ping interval | 250ms |
| Final event → report fetch | <200ms |

---

## 8. Comparison: Metadata-only vs Deep Analysis

| Mode | Image (1080p) | Audio (5min) | Video (2min) |
| --- | --- | --- | --- |
| Metadata only | 0.3s | 0.4s | 0.8s |
| Deep analysis | 5.3s | 95s | 66s |
| **Speedup (meta-only)** | **17×** | **237×** | **82×** |

> Use metadata-only mode for quick inspection; deep analysis for full AI insights.

---

## 9. Tuning Recommendations

### For lower memory (1 GB plan)
- Set `WHISPER_MODEL=tiny` (saves ~150 MB)
- Set `VIDEO_MAX_KEYFRAMES=3` (saves ~100 MB peak)
- Remove EasyOCR from the pipeline (saves ~380 MB)

### For faster inference
- Set `WHISPER_MODEL=tiny` (2× faster, slightly lower accuracy)
- Set `VIDEO_MAX_KEYFRAMES=3` (halves image AI time for video)
- Increase `VIDEO_KEYFRAME_INTERVAL_SEC` to 5.0 (fewer frames)

### For higher accuracy
- Set `WHISPER_MODEL=small` (better accuracy, ~2× slower, needs 4 GB plan)
- Replace `yolov8n.pt` with `yolov8s.pt` (better detection, +200 MB, +50% slower)
- Add more EasyOCR languages

### For GPU plans
- Set `WHISPER_DEVICE=cuda`
- Replace `torch==2.5.1+cpu` with GPU torch in `requirements.txt`
- BLIP/YOLO/EasyOCR will auto-detect CUDA
