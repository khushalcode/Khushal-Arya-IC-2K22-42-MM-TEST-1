# System Architecture Diagram

> Render this file in any Mermaid viewer (GitHub, VS Code Mermaid extension, mermaid.live).

```mermaid
graph TB
    subgraph "Vercel — Frontend (Next.js 16)"
        UI[Universal Media Analyzer UI]
        UE[Upload Zone]
        TL[Stage Timeline]
        LLC[Live Log Console]
        RC[Running Control Bar]
        RC2[Report Card]
        SIP[System Info Panel]
        BSB[Bottom Status Bar]
        AC[Analyzer Client<br/>SSE + fetch]
        
        UI --> UE
        UI --> TL
        UI --> LLC
        UI --> RC
        UI --> RC2
        UI --> SIP
        UI --> BSB
        AC --> UI
    end
    
    subgraph "Railway — Backend (FastAPI, persistent Docker)"
        FA[FastAPI App]
        AR[Analyze Router<br/>POST /api/analyze]
        SR[Status Router<br/>GET /api/status/:id]
        STR[Stream Router<br/>GET /api/stream/:id]
        
        FT[File Type Detector<br/>magic bytes]
        MD[Metadata Extractor<br/>Pillow/exifread/mutagen/ffprobe]
        
        JS[Job Store<br/>in-memory + logs]
        
        AI[AI Image Pipeline<br/>BLIP + YOLO + OCR + k-means]
        AA[AI Audio Pipeline<br/>faster-whisper]
        AV[AI Video Pipeline<br/>OpenCV + image AI + whisper]
        
        FA --> AR
        FA --> SR
        FA --> STR
        AR --> FT
        AR --> MD
        AR --> JS
        JS --> AI
        JS --> AA
        JS --> AV
    end
    
    subgraph "Railway Volume (/data)"
        CW[Cached Model Weights]
        UP[Upload Temp Files]
    end
    
    UE -->|POST multipart| AC
    AC -->|HTTPS| AR
    AC -->|EventSource SSE| STR
    AC -->|GET| SR
    
    STR -.->|read logs| JS
    SR -.->|read job| JS
    
    AI --> CW
    AA --> CW
    AV --> CW
    
    AR --> UP
    AV --> UP
```

## Deployment Topology

```mermaid
graph LR
    subgraph "User Browser"
        B[Browser]
    end
    
    subgraph "Vercel Edge"
        V[Next.js Frontend<br/>Serverless]
    end
    
    subgraph "Railway"
        R[FastAPI Backend<br/>Persistent Docker<br/>1 uvicorn worker]
        RV[Volume:/data<br/>1 GB persistent]
    end
    
    subgraph "HuggingFace Hub"
        HF[Model Downloads<br/>first build only]
    end
    
    B -->|HTTPS| V
    B -->|HTTPS CORS| R
    V -->|NEXT_PUBLIC_API_BASE_URL| R
    R --- RV
    R -.->|first build| HF
```
