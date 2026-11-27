/**
 * Shared types for the Universal Media Analyzer frontend.
 * These mirror the backend's normalized report shape.
 */

export type MediaCategory = "image" | "audio" | "video" | "unknown";

export type JobStatus = "queued" | "running" | "completed" | "failed";

export type LogLevel = "info" | "success" | "warn" | "error";

export interface LogEntry {
  ts: number;       // unix seconds (float)
  level: LogLevel;
  stage: string;    // machine-readable stage key
  msg: string;
}

export interface FileMeta {
  name?: string;
  mime?: string;
  format?: string;
}

export interface AnalyzeResponse {
  job_id: string;
  status: JobStatus;
  file_type: MediaCategory;
  deep_analysis: boolean;
  fast_metadata: Record<string, unknown>;
  report?: ReportPayload | null;
  error?: string | null;
}

export interface StatusResponse {
  job_id: string;
  status: JobStatus;
  file_type: MediaCategory;
  deep_analysis: boolean;
  fast_metadata: Record<string, unknown>;
  ai?: AiPayload | null;
  report?: ReportPayload | null;
  progress?: number | null;
  stage?: string | null;
  error?: string | null;
  started_at?: number | null;
  completed_at?: number | null;
}

export interface ReportPayload {
  file: FileMeta;
  metadata: Record<string, unknown>;
  ai: AiPayload;
}

// ---------- AI payload shapes per category ----------

export interface DetectedObject {
  label: string;
  confidence?: number;
  bbox?: number[];
  error?: string;
}

export interface DominantColor {
  hex: string;
  rgb: [number, number, number];
  proportion: number;
  error?: string;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface AiPayload {
  // Image
  caption?: string | null;
  objects?: DetectedObject[];
  text?: string | null;
  dominant_colors?: DominantColor[];
  // Audio
  transcript?: string | null;
  language?: string | null;
  duration_sec?: number | null;
  language_probability?: number;
  segments?: TranscriptSegment[];
  // Video
  keyframes?: Array<{
    timestamp_sec: number;
    caption?: string | null;
    objects?: DetectedObject[];
    text?: string | null;
    dominant_colors?: DominantColor[];
  }>;
  // Errors
  error?: string;
  note?: string;
}

// ---------- Pipeline stage definitions (frontend-side) ----------

export interface StageDef {
  key: string;        // matches `stage` from backend logs
  label: string;      // human-readable
  category: "image" | "audio" | "video" | "common";
  deepOnly?: boolean;
}

// Stages that the frontend timeline can render. We mark each with the
// category it belongs to so we can show the right pipeline per file type.
export const STAGES: StageDef[] = [
  // common
  { key: "queued", label: "Queued", category: "common" },
  { key: "uploading", label: "Upload", category: "common" },
  { key: "detecting_type", label: "Detect type", category: "common" },
  { key: "extracting_metadata", label: "Metadata", category: "common" },
  // image deep
  { key: "loading_blip", label: "Load BLIP", category: "image", deepOnly: true },
  { key: "captioning", label: "Caption", category: "image", deepOnly: true },
  { key: "detecting_objects", label: "Objects", category: "image", deepOnly: true },
  { key: "reading_text", label: "OCR", category: "image", deepOnly: true },
  { key: "extracting_colors", label: "Colors", category: "image", deepOnly: true },
  // audio deep
  { key: "loading_whisper", label: "Load Whisper", category: "audio", deepOnly: true },
  { key: "transcribing", label: "Transcribe", category: "audio", deepOnly: true },
  // video deep
  { key: "extracting_keyframes", label: "Keyframes", category: "video", deepOnly: true },
  { key: "analyzing_keyframes", label: "Analyze frames", category: "video", deepOnly: true },
  { key: "extracting_audio", label: "Demux audio", category: "video", deepOnly: true },
  // common tail
  { key: "composing_report", label: "Compose", category: "common", deepOnly: true },
  { key: "completed", label: "Done", category: "common" },
  { key: "failed", label: "Failed", category: "common" },
];

export function stagesFor(category: MediaCategory, deep: boolean): StageDef[] {
  const list = STAGES.filter((s) => {
    if (s.category !== "common" && s.category !== category) return false;
    if (s.deepOnly && !deep) return false;
    return true;
  });
  // For metadata-only (non-deep) runs, hide everything except the common
  // pre-Metadata stages + Done.
  if (!deep) {
    return list.filter((s) =>
      ["queued", "uploading", "detecting_type", "extracting_metadata", "completed"].includes(s.key)
    );
  }
  return list;
}
