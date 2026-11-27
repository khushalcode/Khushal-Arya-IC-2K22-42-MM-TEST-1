# Process Flowcharts

> Render in any Mermaid viewer.

## 1. Upload + Analyze Flow

```mermaid
flowchart TD
    Start([User drops file]) --> Upload[POST /api/analyze<br/>multipart upload]
    Upload --> Save[Save to /tmp/uma-uploads/]
    Save --> Detect{Detect file type<br/>via magic bytes}
    Detect -->|Unknown| Err415[Return 415<br/>Unsupported file type]
    Detect -->|Image/Audio/Video| Meta[Extract fast metadata]
    Meta --> Deep{deep_analysis?}
    Deep -->|No| Sync[Return sync JSON report<br/>metadata only]
    Deep -->|Yes| CreateJob[Create job in<br/>in-memory store]
    CreateJob --> SpawnThread[Spawn background<br/>worker thread]
    SpawnThread --> ReturnQueued[Return 200<br/>job_id + queued status]
    ReturnQueued --> StreamSSE[Frontend opens<br/>EventSource stream]
    SpawnThread --> RunPipeline[Run deep AI pipeline]
    RunPipeline --> EmitLogs[Emit structured<br/>log entries]
    EmitLogs --> StreamSSE
    RunPipeline --> Complete{Job complete?}
    Complete -->|No| EmitLogs
    Complete -->|Yes| UpdateJob[Update job status<br/>to completed]
    UpdateJob --> FinalEvent[Send final SSE event]
    FinalEvent --> FetchReport[Frontend fetches<br/>GET /api/status/:id]
    FetchReport --> ShowReport[Display report card]
```

## 2. Deep Analysis Pipeline (per file type)

```mermaid
flowchart TD
    Start([Job starts]) --> CheckType{File type?}
    
    CheckType -->|Image| ImgPipeline[Image Pipeline]
    CheckType -->|Audio| AudPipeline[Audio Pipeline]
    CheckType -->|Video| VidPipeline[Video Pipeline]
    
    subgraph ImgPipeline [Image Pipeline]
        I1[Load BLIP-base] --> I2[Generate caption]
        I2 --> I3[Load YOLOv8n]
        I3 --> I4[Detect objects<br/>conf > 0.35]
        I4 --> I5[Run EasyOCR<br/>text extraction]
        I5 --> I6[k-means dominant colors<br/>top 5]
    end
    
    subgraph AudPipeline [Audio Pipeline]
        A1[Load faster-whisper<br/>base, int8] --> A2[Transcribe with<br/>VAD filter]
        A2 --> A3[Detect language<br/>auto]
        A3 --> A4[Generate segments<br/>start/end/text]
    end
    
    subgraph VidPipeline [Video Pipeline]
        V1[Extract keyframes<br/>OpenCV, every 2s<br/>max 6] --> V2[For each keyframe:<br/>run image pipeline]
        V2 --> V3[Extract audio track<br/>ffmpeg → 16kHz WAV]
        V3 --> V4[Transcribe audio<br/>faster-whisper]
    end
    
    ImgPipeline --> Compose[Compose normalized<br/>JSON report]
    AudPipeline --> Compose
    VidPipeline --> Compose
    Compose --> Done([Job completed])
```

## 3. SSE Streaming Flow

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend (FastAPI)
    participant JS as Job Store
    
    FE->>BE: EventSource GET /api/stream/:id
    BE->>JS: snapshot_logs(since=0)
    JS-->>BE: existing log entries
    BE-->>FE: data: {log entry} (replay)
    
    loop Every 250ms
        BE->>JS: snapshot_logs(since=cursor)
        alt New logs available
            JS-->>BE: new entries
            BE-->>FE: data: {log entry}
        else No new logs
            BE-->>FE: data: {type:"status", progress, stage}
        end
    end
    
    alt Job completes
        BE-->>FE: data: {type:"final", status:"completed"}
        FE->>BE: GET /api/status/:id
        BE-->>FE: 200 {full report}
        FE->>FE: Display report card
    else Job fails
        BE-->>FE: data: {type:"final", status:"failed", error}
        FE->>FE: Show error
    end
```

## 4. Frontend State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    
    Idle --> Running: User clicks Run<br/>with valid file
    Running --> Running: SSE log entries<br/>update progress
    Running --> Done: final event<br/>status=completed
    Running --> Failed: final event<br/>status=failed
    Running --> Idle: User clicks Cancel
    
    Done --> Idle: User clicks Reset
    Failed --> Idle: User clicks Reset
    
    Done --> Done: Switch tabs<br/>Process log / Report
    Done --> Done: Toggle View More<br/>System Info
```
