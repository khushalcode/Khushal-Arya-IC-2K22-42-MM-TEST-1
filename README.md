# Multimedia Systems Lab 🎬

> **Summary**
> This repository contains the practical implementations, code, and assignments
> for the **Multimedia Systems Lab**, with the **Universal Media Analyzer** — a
> full-stack web app — as the capstone project.

The lab work is organised into eight topic **clusters** (plus a `MM_LAB_TEST-1`
folder and a `dataSet/` of test media) that mirror the standard Multimedia
Systems Lab syllabus: fundamentals → image → audio → video → compression →
communication → interactive → advanced AI. The capstone web app at the
repository root (`src/`, `backend/`) ties every cluster together into a single
deployed product.

---

## 🎥 Video Demonstration

> **Note:** demo video URLs are placeholders — replace them with your own
> recordings of the lab tests and the capstone UI.

- **MM Lab Test 1** — `【your-test-1-demo-url】`
- **MM Lab Test 2 — Apple Catcher Game** — `【your-test-2-demo-url】`
- **Capstone — Universal Media Analyzer UI walkthrough** — `【your-capstone-demo-url】`

---

## 📁 Folder Structure

```text
universal-media-analyzer/
│
├── Cluster01-MMFundamental/        # Multimedia Fundamentals & Sampling
│   ├── new.py                      # Continuous signal generation & sampling (Nyquist)
│   ├── second.py                   # Image loading, metadata & grayscale conversion
│   └── Screenshot *.png            # Output screenshots of plots and images
│
├── cluster02-ImageProcessing/      # Image Processing
│   └── ImgProcessing.py/
│       └── ImageProcessing.py      # Image filtering, transformations & enhancement
│
├── cluster03-AudioProcessing/      # Audio Processing
│   ├── Audio.py                    # Audio file metadata analyzer (FFprobe)
│   ├── AudioCloning.py             # Voice cloning, pitch/timbre shift & spectral morphing
│   ├── voice_cloning.py            # ElevenLabs API voice-cloning demo
│   ├── sample_voice.ogg            # Test voice sample
│   ├── cloned_audio.wav            # Generated clone output
│   └── WhatsApp Ptt *.opus         # Test audio sample
│
├── cluster04-Vedio-Analyser/       # Video Analysis
│   └── Vedio.py                    # Video frame extraction and property analysis
│
├── cluster05-Compression/          # Media Compression
│   └── Compression.py              # Lossless (RLE) + lossy (8×8 DCT) compression
│
├── cluster06-MM-coomuncication/    # Multimedia Communication
│   └── ruf.py                      # Socket media streaming — server + client + self-test
│
├── cluster07-Interective-MM/       # Interactive Multimedia
│   └── ruf.py                      # Interactive video player with A/V-sync visualizer
│
├── Cluster08-Advance-Multimedia-AI/# Advanced Multimedia AI
│   └── adv.py                      # k-means colors, Haar face detection, contour analysis
│
├── capstone/                       # Final Capstone Project (see capstone/README.md)
│
├── dataSet/                        # Test media assets
│   ├── AudioFile.mp3
│   ├── flower.jpg
│   ├── flower2.jpg
│   └── voiceover.mp4
│
├── MM_LAB_TEST-1/                  # Lab test scripts
│   ├── Cluster01-Image-Processing/
│   ├── Cluster02-Audio-Processing/
│   ├── Cluster03-Video-Processing/
│   ├── Cluster04-Voice-Cloning/
│   └── Cluster05-Image-Optimization-and-Text-Recognition/
│
├── docs/                           # Documentation, diagrams & experimental results
│   ├── diagrams/
│   │   ├── architecture/
│   │   ├── flowcharts/
│   │   ├── uml/
│   │   └── drawio/
│   ├── experimental-results/
│   └── screenshots/
│
├── src/                            # Next.js 16 frontend (capstone)
├── backend/                        # FastAPI backend (capstone, Railway)
├── prisma/
├── public/
├── examples/
├── PROJECT_REPORT.md               # Full project report + gap analysis
├── README.md                       # This file
└── ...
```

---

## 📑 File & Folder Descriptions

### 1. Cluster01-MMFundamental
* **`new.py`**: Generates a continuous 5 Hz sinusoidal signal, samples it across
  multiple sampling frequencies (100 Hz, 20 Hz, 10 Hz, 5 Hz), and demonstrates
  the Nyquist sampling theorem along with signal reconstruction.
* **`second.py`**: Loads an image using OpenCV, extracts image metadata (shape,
  dimensions, data type, min/max pixel values), converts it from BGR to
  grayscale, and plots the side-by-side comparison using Matplotlib.
* **Screenshots**: Visual output plots of the sampled waveforms and image
  processing results.

### 2. cluster02-ImageProcessing
* **`ImageProcessing.py`**: Implements digital image manipulation tasks such as
  spatial filtering, image enhancement, and transformations (uses Pillow).

### 3. cluster03-AudioProcessing
* **`Audio.py`**: Extracts and analyzes detailed audio file metadata using
  `ffprobe` (Duration, Bit Rate, Sample Rate, Channels, Codec, and tags).
* **`AudioCloning.py`**: Performs voice cloning and timbre transfer by
  resampling (pitch shift) plus a Butterworth formant filter, and plots the
  original vs. cloned waveform.
* **`voice_cloning.py`**: Cloud voice-cloning demo using the ElevenLabs API.
* **Sample audio**: Test voice recordings for analysis and cloning.

### 4. cluster04-Vedio-Analyser
* **`Vedio.py`**: Reads video files via `ffprobe` to analyze codec, resolution,
  frame rate, and audio stream properties.

### 5. cluster05-Compression
* **`Compression.py`**: Implements **lossless** (Run-Length Encoding) and
  **lossy** (8×8 block DCT + uniform quantization, JPEG-style) compression on
  an image. Reports sizes, compression ratios, and PSNR; saves the
  reconstructed image. Run it directly to see both techniques compared.

### 6. cluster06-MM-coomuncication
* **`ruf.py`**: A TCP socket media streamer. `--server` streams a media file in
  size-prefixed chunks; `--client` receives and reconstructs it; `--selftest`
  (default) spawns the server in a thread and verifies byte-for-byte transfer.

### 7. cluster07-Interective-MM
* **`ruf.py`**: A keyboard-controlled interactive video player with an
  A/V-sync visualizer bar drawn per frame. Controls: SPACE pause/resume,
  LEFT/RIGHT seek ±2 s, r restart, q quit. Requires a display.

### 8. Cluster08-Advance-Multimedia-AI
* **`adv.py`**: Applies classic ML/AI to multimedia without a deep-learning
  framework: k-means dominant-color extraction (unsupervised), Haar-cascade
  face detection (supervised, Viola-Jones), and Canny + contour structural
  analysis. Saves an annotated output image with the color palette strip.

### 9. dataSet
Test datasets and sample media files used across the clusters:
* **`AudioFile.mp3`** — sample audio recording
* **`flower.jpg` / `flower2.jpg`** — sample test images
* **`voiceover.mp4`** — sample video clip

### 10. MM_LAB_TEST-1
Five sub-clusters from the lab test: image analysis, audio analysis, video
analysis, voice cloning (incl. a Fish-Audio cloning demo), and image
optimization + text recognition.

### 11. docs, capstone & web app
* **`docs/`** — architecture diagrams, flowcharts, UML, experimental results,
  screenshots (Mermaid sources).
* **`capstone/`** — points at the **Universal Media Analyzer** web app
  (`src/` + `backend/`) which is the capstone project. See `capstone/README.md`
  for how each lab cluster maps to a capstone module.

---

## 🛠️ Prerequisites & Setup

### Requirements
* **Python 3.8+**
* **FFmpeg / FFprobe** (installed and on `PATH`) — used by `Audio.py`,
  `Vedio.py`, and the capstone backend.
* **Node.js 18+** (for the capstone frontend).

### Install lab dependencies
```bash
pip install numpy matplotlib opencv-python pillow scipy
# optional, for the cloud voice-cloning demo:
pip install requests
```

### Run lab experiments
```bash
python Cluster01-MMFundamental/new.py                 # signal sampling
python Cluster01-MMFundamental/second.py              # image fundamentals
python cluster02-ImageProcessing/ImgProcessing.py/ImageProcessing.py
python cluster03-AudioProcessing/Audio.py             # audio metadata
python cluster03-AudioProcessing/AudioCloning.py      # voice cloning
python cluster04-Vedio-Analyser/Vedio.py              # video metadata
python cluster05-Compression/Compression.py           # compression
python cluster06-MM-coomuncication/ruf.py --selftest  # socket streaming
python cluster07-Interective-MM/ruf.py                # interactive player (needs display)
python Cluster08-Advance-Multimedia-AI/adv.py         # AI/ML on images
```

> All scripts use paths relative to their own location (`../dataSet/...`), so
> they run from anywhere without editing.

---

# Capstone — Universal Media Analyzer (Web App)

A full-stack web app that analyzes **images, audio, and video** using only
local open-source models — no paid AI APIs.

- **Frontend** (Vercel): Next.js 16 + Tailwind + shadcn/ui. Upload zone, Deep
  Analysis toggle, live SSE job streaming, normalized report card, JSON / PDF
  export.
- **Backend** (Railway, Docker, persistent process): FastAPI. Magic-byte file
  detection, fast metadata extraction (Pillow / exifread / mutagen / ffprobe),
  and optional deep AI extraction (BLIP-base, YOLOv8n, EasyOCR, k-means,
  faster-whisper) running on CPU.

## Project Information

| Field | Details |
| --- | --- |
| **Project** | Universal Media Analyzer |
| **Version** | v1.3 |
| **Architecture** | Two-service: Next.js frontend (Vercel) + FastAPI backend (Railway) |
| **Models** | BLIP-base, YOLOv8n, EasyOCR, faster-whisper, scikit-learn k-means |
| **Cloud APIs** | None — all inference runs locally on CPU |
| **License** | MIT (code); model weights retain their original licenses |

## Objectives

- Understand the fundamentals of multimedia systems (file types, containers, codecs).
- Implement image, audio, and video processing techniques.
- Explore Artificial Intelligence in multimedia systems (captioning, detection, OCR, transcription).
- Perform performance and complexity analysis (per-model timing, memory profiling).
- Practice modular and reusable programming (services / routers / components).
- Implement proper error handling (HTTP exceptions, graceful model-load failures, SSE fallback).
- Maintain projects using Git and GitHub (conventional commits, documentation, diagrams).

## Architecture

```
┌─────────────────────┐         ┌──────────────────────────────────────┐
│  Vercel (frontend)  │         │  Railway (backend, persistent)        │
│  Next.js 16         │         │  FastAPI + uvicorn (workers=1)        │
│  - upload UI        │  HTTPS  │  - POST /api/analyze                  │
│  - deep toggle      │ ──────► │  - GET  /api/status/{job_id}          │
│  - status polling   │         │  - GET  /api/stream/{job_id} (SSE)    │
│  - report card      │         │  - GET  /health                       │
│  - JSON / PDF export│         │                                       │
│                     │         │  Models (loaded once at startup):     │
│  Env:               │         │   - BLIP-base (transformers)          │
│  NEXT_PUBLIC_       │         │   - YOLOv8n (ultralytics)             │
│  API_BASE_URL ──────┼────────►│   - EasyOCR                           │
└─────────────────────┘         │   - faster-whisper (base, int8)       │
                                │                                       │
                                │  Volume mount (/data):                │
                                │   - cached model weights              │
                                │   - persist across redeploys          │
                                └──────────────────────────────────────┘
```

See `PROJECT_REPORT.md` for the complete gap analysis, full architecture
diagrams, UML, experimental results, and deployment guide.

## Repository layout (web app)

```
.
├── src/                          # Next.js frontend
│   ├── app/
│   │   ├── layout.tsx
│   │   └── page.tsx              # Upload + status + report — single page
│   ├── components/
│   │   ├── media/                # upload-zone, live-log, stage-timeline, report-card ...
│   │   └── ui/                   # shadcn/ui primitives
│   └── lib/
│       ├── analyzer-types.ts     # TS types mirroring backend models
│       └── analyzer-client.ts    # API client + JSON/PDF export
│
├── backend/                      # FastAPI backend (deployed to Railway)
│   ├── app/
│   │   ├── main.py               # FastAPI app + lifespan model loader
│   │   ├── config.py             # Pydantic settings (env-driven)
│   │   ├── models.py             # Normalized report Pydantic models
│   │   ├── routers/
│   │   │   ├── analyze.py        # POST /api/analyze
│   │   │   ├── status.py         # GET /api/status/{job_id}
│   │   │   └── stream.py         # GET /api/stream/{job_id} (SSE)
│   │   └── services/
│   │       ├── file_type.py      # Magic-byte detection
│   │       ├── metadata.py       # Pillow / exifread / mutagen / ffprobe
│   │       ├── ai_image.py       # BLIP + YOLO + EasyOCR + k-means
│   │       ├── ai_audio.py       # faster-whisper
│   │       ├── ai_video.py       # OpenCV keyframes + image AI + audio AI
│   │       └── jobs.py           # In-memory background job store
│   ├── Dockerfile                # Railway-optimized, CPU-only
│   ├── requirements.txt
│   └── .env.example
│
└── README.md                     # This file
```

## API reference

### `POST /api/analyze`
**multipart/form-data:** `file` (the media), `deep_analysis` (bool, default `false`).
- When `deep_analysis=false`: returns the synchronous report with fast metadata.
- When `deep_analysis=true`: returns `{ job_id, status: "queued" }`; poll
  `GET /api/status/{job_id}` or subscribe to `GET /api/stream/{job_id}`.

### `GET /api/status/{job_id}`
Returns `{ status, progress, stage, fast_metadata, ai, report, error }`.
`status` is `queued | running | completed | failed`.

### `GET /api/stream/{job_id}` (Server-Sent Events)
Live stream of structured log entries emitted by the backend pipeline. The
frontend's live log console subscribes via `EventSource` and renders each
entry as it arrives. Emits `data:` JSON lines plus periodic `status` pings
and a final `final` event.

### `GET /health`
Liveness probe used by Railway. Returns `{ "ok": true, "cache_dir": "/data" }`.

## Deployment

### Backend → Railway
1. Push this repo to GitHub.
2. Railway → New Project → Deploy from GitHub repo. Root directory: `backend/`.
3. Add a persistent volume mounted at `/data` (for cached model weights).
4. Set env vars (see `backend/.env.example`):

   | Variable | Required | Example |
   | --- | --- | --- |
   | `CORS_ORIGINS` | yes | `https://your-app.vercel.app` |
   | `CACHE_DIR` | no | `/data` |
   | `BLIP_MODEL` | no | `Salesforce/blip-image-captioning-base` |
   | `YOLO_MODEL` | no | `yolov8n.pt` |
   | `WHISPER_MODEL` | no | `base` |
   | `WHISPER_DEVICE` | no | `cpu` |
   | `WHISPER_COMPUTE_TYPE` | no | `int8` |
   | `VIDEO_MAX_KEYFRAMES` | no | `6` |
   | `MAX_UPLOAD_MB` | no | `50` |

### Frontend → Vercel
1. Vercel → New Project → Import the GitHub repo.
2. Framework preset: Next.js. Root directory: project root (where `package.json` lives).
3. Env vars:

   | Variable | Required | Example |
   | --- | --- | --- |
   | `NEXT_PUBLIC_API_BASE_URL` | yes | `https://your-api.up.railway.app` |

### Local dev
```bash
# backend
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload

# frontend
bun install && bun run dev      # http://localhost:3000
```

## Models & dependencies

| Layer | Library / Model | Purpose |
| --- | --- | --- |
| Image metadata | `Pillow` + `exifread` | Dimensions, format, EXIF, color mode |
| Audio metadata | `mutagen` | Duration, codec, bitrate, tags |
| Video metadata | `ffmpeg-python` (ffprobe) | Container, resolution, fps, codecs |
| Captioning | `Salesforce/blip-image-captioning-base` | Image caption generation |
| Object detect | `ultralytics` YOLOv8n | Bounding boxes + labels |
| OCR | `EasyOCR` | Text extraction from images |
| Color palette | `scikit-learn` k-means | Top-5 dominant colors |
| Transcription | `faster-whisper` (base, int8) | Speech-to-text with VAD |
| Video frames | `opencv-python-headless` | Keyframe extraction at fixed interval |

All model weights are cached on the mounted Railway volume so they survive
redeploys and don't re-download on cold starts.

## Limitations & tuning notes

- **Single uvicorn worker.** Deep AI runs in-process and the job store is
  in-memory. Scale horizontally with multiple replicas + a shared Redis job
  store in a future iteration.
- **CPU only.** The base combo fits comfortably in 2 GB RAM. Image analysis
  5–20 s; audio ~1–3× realtime; video depends on duration and
  `VIDEO_MAX_KEYFRAMES`.
- **Upload size** capped at 50 MB by default (`MAX_UPLOAD_MB`).
- **Job TTL** — finished jobs pruned after 1 hour (`JOB_TTL_SEC`).

## License

MIT. Model weights retain their original licenses (BLIP = BSD-3, YOLOv8 =
AGPL-3, EasyOCR = Apache-2, faster-whisper = MIT).
# Khushal-Arya-IC-2K22-42-MM-TEST-1
# Khushal-Arya-IC-2K22-42-MM-TEST-1
