# Capstone Project — Universal Media Analyzer

This directory marks the **capstone project** slot for the Multimedia Systems
Lab. The capstone for this repository is the **Universal Media Analyzer** — a
full-stack web application that lives alongside these lab scripts at the
repository root (`../src/`, `../backend/`).

## What it is

A two-service web app that analyzes **images, audio, and video** with
local open-source AI models — no paid cloud APIs.

- **Frontend** (`../src/`): Next.js 16 + Tailwind + shadcn/ui. Upload zone,
  deep-analysis toggle, live SSE job streaming, normalized report card,
  JSON / PDF export.
- **Backend** (`../backend/`): FastAPI on Railway (persistent Docker).
  Magic-byte file detection, fast metadata (Pillow / exifread / mutagen /
  ffprobe), and optional deep AI extraction (BLIP-base, YOLOv8n, EasyOCR,
  scikit-learn k-means, faster-whisper) on CPU.

## How the capstone ties the lab clusters together

| Lab cluster | Capstone module |
| --- | --- |
| Cluster01 — fundamentals | `backend/app/services/file_type.py`, `metadata.py` |
| cluster02 — image processing | `backend/app/services/ai_image.py` (BLIP / YOLO / OCR / k-means) |
| cluster03 — audio processing | `backend/app/services/ai_audio.py` (faster-whisper) |
| cluster04 — video analyser | `backend/app/services/ai_video.py` (keyframe extraction + AI) |
| cluster05 — compression | int8 model quantization + on-disk weight caching |
| cluster06 — communication | SSE streaming of live logs (`backend/app/routers/stream.py`) |
| cluster07 — interactive | the Next.js UI itself (upload, controls, live report) |
| Cluster08 — advanced AI | BLIP captioning, YOLO detection, Whisper transcription |

## Run it

See the root `README.md` for the full setup. Quick start:

```bash
# backend
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload

# frontend
npm install && npm run dev
```

Open http://localhost:3000, drop a media file, toggle **Deep analysis**, and
watch the backend stream its work in real time.
