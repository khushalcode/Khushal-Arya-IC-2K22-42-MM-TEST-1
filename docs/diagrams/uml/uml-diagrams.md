# UML Diagrams

> Render in any Mermaid viewer.

## 1. Class Diagram — Backend Services

```mermaid
classDiagram
    class Settings {
        +cache_dir: Path
        +cors_origins: str
        +blip_model: str
        +yolo_model: str
        +whisper_model: str
        +whisper_device: str
        +whisper_compute_type: str
        +video_max_keyframes: int
        +video_keyframe_interval_sec: float
        +job_ttl_sec: int
        +max_upload_mb: int
        +model_cache_dir() Path
        +whisper_cache_dir() Path
        +cors_origin_list() list
    }
    
    class FileType {
        +category: str
        +mime: str
        +format: str
        +is_known: bool
    }
    
    class FileTypeDetector {
        +detect_file_type(path: str) FileType
    }
    
    class MetadataExtractor {
        +extract_image_metadata(path: str) dict
        +extract_audio_metadata(path: str) dict
        +extract_video_metadata(path: str) dict
    }
    
    class AIImagePipeline {
        -_blip_processor
        -_blip_model
        -_yolo
        -_easyocr
        +ensure_loaded() void
        +caption_image(img) str
        +detect_objects(img) list
        +read_text(img) str
        +dominant_colors(img) list
        +analyze_image(path, log_cb) dict
    }
    
    class AIAudioPipeline {
        -_whisper_model
        +ensure_loaded() void
        +transcribe_audio(path, log_cb) dict
    }
    
    class AIVideoPipeline {
        +extract_keyframes(path) list
        +extract_audio_track(video, out_dir) str
        +analyze_video(path, progress_cb, log_cb) dict
    }
    
    class Job {
        +job_id: str
        +status: str
        +file_type: str
        +deep_analysis: bool
        +fast_metadata: dict
        +ai: dict
        +progress: int
        +stage: str
        +error: str
        +started_at: float
        +completed_at: float
        +file_path: str
        +logs: list
    }
    
    class JobStore {
        -_jobs: dict
        -_lock: RLock
        +create_job(file_type, deep, meta, path) Job
        +get_job(job_id) Job
        +update_job(job_id, fields) void
        +add_log(job_id, level, stage, msg) void
        +snapshot_logs(job_id, since) list
        +run_in_thread(job_id, fn) Thread
        +make_logger(job_id) callable
        +prune_jobs() void
    }
    
    class AnalyzeRouter {
        +analyze(file, deep_analysis) AnalyzeResponse
        -_save_upload(upload, log) str
        -_fast_metadata(category, path, log) dict
        -_run_deep(category, path, log) callable
    }
    
    class StatusRouter {
        +get_status(job_id) StatusResponse
    }
    
    class StreamRouter {
        +stream_logs(job_id) StreamingResponse
        -_sse(data) str
    }
    
    class FastAPIApp {
        +lifespan(app) contextmanager
        +include_router(analyze)
        +include_router(status)
        +include_router(stream)
        +root() dict
        +health() dict
    }
    
    Settings --> FileTypeDetector : uses
    Settings --> AIImagePipeline : configures
    Settings --> AIAudioPipeline : configures
    Settings --> AIVideoPipeline : configures
    
    FileTypeDetector ..> FileType : creates
    MetadataExtractor ..> FileType : uses category
    
    AnalyzeRouter --> FileTypeDetector : calls
    AnalyzeRouter --> MetadataExtractor : calls
    AnalyzeRouter --> JobStore : create_job + run_in_thread
    
    StatusRouter --> JobStore : get_job
    StreamRouter --> JobStore : snapshot_logs
    
    JobStore --> Job : manages
    JobStore --> AIImagePipeline : spawns
    JobStore --> AIAudioPipeline : spawns
    JobStore --> AIVideoPipeline : spawns
    
    AIVideoPipeline --> AIImagePipeline : reuses per keyframe
    AIVideoPipeline --> AIAudioPipeline : reuses for audio
    
    FastAPIApp --> AnalyzeRouter
    FastAPIApp --> StatusRouter
    FastAPIApp --> StreamRouter
```

## 2. Sequence Diagram — Deep Analysis Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant BE as FastAPI Backend
    participant JS as JobStore
    participant W as Worker Thread
    participant ML as Models (BLIP/YOLO/OCR/Whisper)
    
    User->>FE: Drop file + click Run
    FE->>BE: POST /api/analyze (multipart)
    
    BE->>BE: Save upload to /tmp
    BE->>BE: Detect magic bytes
    BE->>BE: Extract fast metadata
    
    BE->>JS: create_job()
    JS-->>BE: job_id
    
    BE->>JS: make_logger(job_id)
    JS-->>BE: log_cb closure
    
    BE->>W: run_in_thread(job_id, fn)
    W->>JS: update_job(status=running)
    W->>JS: add_log("starting")
    
    BE-->>FE: 200 {job_id, status: queued}
    
    FE->>BE: EventSource /api/stream/:id
    BE->>JS: snapshot_logs(since=0)
    JS-->>BE: existing logs
    BE-->>FE: data: {log entries}
    
    W->>ML: Load BLIP-base
    ML-->>W: ready
    W->>JS: add_log("loading_blip", success)
    BE-->>FE: data: {log: "BLIP-base ready"}
    
    W->>ML: caption_image(img)
    ML-->>W: "a dog on a beach"
    W->>JS: add_log("captioning", success, caption)
    BE-->>FE: data: {log: caption}
    
    W->>ML: detect_objects(img)
    ML-->>W: [{dog, 0.91}, ...]
    W->>JS: add_log("detecting_objects", success)
    BE-->>FE: data: {log}
    
    W->>ML: read_text(img)
    ML-->>W: "EXIT"
    W->>JS: add_log("reading_text", success)
    
    W->>ML: dominant_colors(img)
    ML-->>W: [{#aabbcc, 0.42}, ...]
    W->>JS: add_log("extracting_colors", success)
    
    W->>JS: update_job(status=completed, ai=result)
    W->>JS: add_log("completed", success)
    
    BE-->>FE: data: {type: final, status: completed}
    FE->>BE: GET /api/status/:id
    BE->>JS: get_job(job_id)
    JS-->>BE: Job with ai + report
    BE-->>FE: 200 {report: {...}}
    
    FE->>User: Display report card
```

## 3. Component Diagram — Frontend

```mermaid
graph TB
    subgraph "Next.js App"
        Page[page.tsx<br/>Phase-driven layout]
        
        subgraph "Media Components"
            BG[BackgroundFX]
            UZ[UploadZone]
            ST[StageTimeline]
            LL[LiveLogConsole]
            RCB[RunningControlBar]
            SB[StatusPanel / CurrentStageBar]
            RC[ReportCard]
            SIP[SystemInfoPanel]
            BSB[BottomStatusBar]
        end
        
        subgraph "Lib"
            AC[analyzer-client.ts<br/>SSE + fetch + export]
            AT[analyzer-types.ts<br/>TS types + STAGES]
        end
    end
    
    Page --> BG
    Page --> UZ
    Page --> ST
    Page --> LL
    Page --> RCB
    Page --> RC
    Page --> SIP
    Page --> BSB
    Page --> AC
    AC --> AT
    RC --> AT
    
    AC -.->|POST /analyze| Backend[FastAPI]
    AC -.->|EventSource /stream| Backend
    AC -.->|GET /status| Backend
```
