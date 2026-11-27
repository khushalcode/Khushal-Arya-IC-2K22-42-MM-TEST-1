/**
 * Typed client for the Universal Media Analyzer backend.
 *
 * The backend URL comes from `NEXT_PUBLIC_API_BASE_URL` (set on Vercel).
 * If unset, calls will throw a friendly error that the UI can surface.
 *
 * Flow:
 *   1. POST /api/analyze  -> returns { job_id, ... } (synchronous if no deep)
 *   2. For deep jobs: open EventSource on /api/stream/{job_id} to get
 *      live log entries + status pings. When a `final` event arrives,
 *      fetch the full report from /api/status/{job_id}.
 */

import type {
  AnalyzeResponse,
  LogEntry,
  ReportPayload,
  StatusResponse,
} from "./analyzer-types";

export function getApiBaseUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!url) return null;
  return url.replace(/\/+$/, "");
}

export class AnalyzerError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = "AnalyzerError";
  }
}

export interface StreamHandlers {
  onLog?: (entry: LogEntry) => void;
  onStatus?: (status: string, progress: number, stage: string) => void;
  onFinal?: (status: string, error?: string | null) => void;
  onError?: (err: Event) => void;
}

/**
 * Kick off analysis. Returns either a finished report (synchronous metadata
 * path) or, for deep analysis, opens an SSE stream and resolves when the
 * job terminates.
 */
export async function analyzeFile(
  file: File,
  deepAnalysis: boolean,
  handlers: StreamHandlers,
): Promise<ReportPayload> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AnalyzerError(
      "Backend URL is not configured. Set NEXT_PUBLIC_API_BASE_URL to your Railway backend URL.",
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("deep_analysis", deepAnalysis ? "true" : "false");

  const res = await fetch(`${base}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new AnalyzerError(
      `Upload failed (${res.status}): ${text || res.statusText}`,
      res.status,
    );
  }

  const data: AnalyzeResponse = await res.json();

  // Fast path — metadata returned synchronously
  if (!deepAnalysis && data.report) {
    return data.report;
  }

  // Deep path — open SSE stream
  return streamJob(data.job_id, handlers);
}

/**
 * Open an EventSource on /api/stream/{job_id}. Resolves with the final
 * report when the job completes; rejects on failure or stream error.
 */
export function streamJob(
  jobId: string,
  handlers: StreamHandlers,
): Promise<ReportPayload> {
  const base = getApiBaseUrl();
  if (!base) {
    return Promise.reject(new AnalyzerError("Backend URL is not configured."));
  }

  return new Promise<ReportPayload>((resolve, reject) => {
    const url = `${base}/api/stream/${jobId}`;
    const es = new EventSource(url);

    let finalStatus: string | null = null;
    let finalError: string | null = null;

    es.onmessage = (e) => {
      // Skip the [DONE] sentinel if backend ever sends it
      if (e.data === "[DONE]") {
        es.close();
        return;
      }
      try {
        const payload = JSON.parse(e.data);
        if (payload.type === "final") {
          finalStatus = payload.status;
          finalError = payload.error ?? null;
          handlers.onFinal?.(payload.status, finalError);
          es.close();
          // Fetch the full report
          fetchReport(jobId).then(resolve, reject);
        } else if (payload.type === "status") {
          handlers.onStatus?.(payload.status, payload.progress ?? 0, payload.stage ?? "");
        } else {
          // Regular log entry
          handlers.onLog?.(payload as LogEntry);
          // Also surface as a status update (so the progress bar tracks)
          if (payload.stage) {
            handlers.onStatus?.("running", 0, payload.stage);
          }
        }
      } catch (err) {
        // Ignore malformed payloads — SSE is robust to occasional junk
      }
    };

    es.onerror = (err) => {
      // If we already got a final event, ignore errors after close
      if (finalStatus) return;
      handlers.onError?.(err);
      // EventSource auto-reconnects which can cause duplicate logs.
      // For a job stream, treat persistent errors as fatal.
      es.close();
      // Try fetching status once as a fallback — maybe the job already finished
      fetchReport(jobId).then(resolve, (e) => reject(new AnalyzerError(
        `Stream disconnected and report fetch failed: ${e.message}`,
      )));
    };

    // Safety timeout: 15 minutes
    setTimeout(() => {
      if (!finalStatus) {
        es.close();
        reject(new AnalyzerError("Timed out waiting for analysis to complete."));
      }
    }, 15 * 60 * 1000);
  });
}

async function fetchReport(jobId: string): Promise<ReportPayload> {
  const base = getApiBaseUrl();
  if (!base) throw new AnalyzerError("Backend URL is not configured.");
  const res = await fetch(`${base}/api/status/${jobId}`);
  if (!res.ok) {
    throw new AnalyzerError(`Status fetch failed (${res.status})`, res.status);
  }
  const data: StatusResponse = await res.json();
  if (data.status === "failed") {
    throw new AnalyzerError(data.error || "Analysis failed.");
  }
  if (!data.report) {
    throw new AnalyzerError("Job completed but no report was returned.");
  }
  return data.report;
}

/**
 * Convert a ReportPayload into a flat, human-readable JSON document
 * suitable for download.
 */
export function buildExportJson(report: ReportPayload): string {
  return JSON.stringify(
    {
      generated_at: new Date().toISOString(),
      file: report.file,
      metadata: report.metadata,
      ai: report.ai,
    },
    null,
    2,
  );
}

/**
 * Open a print-friendly window with the report and trigger the browser's
 * print dialog. The user can then choose "Save as PDF" as the destination.
 */
export function exportReportAsPdf(report: ReportPayload): void {
  const html = renderReportHtml(report);
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) {
    alert("Pop-up blocked. Please allow pop-ups to export as PDF.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    w.focus();
    w.print();
  }, 400);
}

function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderReportHtml(report: ReportPayload): string {
  const meta = report.metadata || {};
  const ai = report.ai || {};

  const metaRows = Object.entries(meta)
    .map(
      ([k, v]) =>
        `<tr><td class="k">${escapeHtml(k)}</td><td class="v">${escapeHtml(
          typeof v === "object" ? JSON.stringify(v, null, 2) : v,
        )}</td></tr>`,
    )
    .join("");

  const colorSwatches = (ai.dominant_colors || [])
    .map(
      (c) =>
        `<div class="swatch"><div class="chip" style="background:${escapeHtml(c.hex)}"></div><div><div class="hex">${escapeHtml(c.hex)}</div><div class="prop">${Math.round((c.proportion || 0) * 100)}%</div></div></div>`,
    )
    .join("");

  const objects = (ai.objects || [])
    .map(
      (o) =>
        `<span class="obj">${escapeHtml(o.label)}${o.confidence ? ` <em>${Math.round(o.confidence * 100)}%</em>` : ""}</span>`,
    )
    .join("");

  const segments = (ai.segments || [])
    .map(
      (s) =>
        `<div class="seg"><span class="t">${formatTime(s.start)} → ${formatTime(s.end)}</span><span class="txt">${escapeHtml(s.text)}</span></div>`,
    )
    .join("");

  const keyframes = (ai.keyframes || [])
    .map(
      (kf, i) =>
        `<div class="kf"><h4>Keyframe ${i + 1} <span class="ts">@ ${formatTime(kf.timestamp_sec)}</span></h4>
         ${kf.caption ? `<div class="cap">${escapeHtml(kf.caption)}</div>` : ""}
         ${(kf.dominant_colors || [])
           .map(
             (c) =>
               `<div class="chip-sm" style="background:${escapeHtml(c.hex)}" title="${escapeHtml(c.hex)}"></div>`,
           )
           .join("")}
         ${(kf.objects || [])
           .map(
             (o) =>
               `<span class="obj">${escapeHtml(o.label)}</span>`,
           )
           .join("")}
         ${kf.text ? `<div class="cap"><strong>OCR:</strong> ${escapeHtml(kf.text)}</div>` : ""}
       </div>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Media Analysis Report — ${escapeHtml(report.file?.name || "file")}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1a1a1a; padding: 32px; max-width: 900px; margin: 0 auto; line-height: 1.5; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 28px 0 8px; padding-bottom: 6px; border-bottom: 1px solid #e5e5e5; }
  h3 { font-size: 14px; margin: 16px 0 6px; color: #555; text-transform: uppercase; letter-spacing: 0.05em; }
  h4 { font-size: 13px; margin: 12px 0 4px; }
  .meta { color: #777; font-size: 12px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  td { padding: 4px 8px; vertical-align: top; border-bottom: 1px solid #f0f0f0; }
  td.k { width: 35%; color: #666; font-weight: 500; }
  td.v { word-break: break-word; white-space: pre-wrap; font-family: ui-monospace, "SF Mono", Consolas, monospace; font-size: 11px; }
  .caption { font-size: 14px; font-style: italic; color: #222; padding: 8px 12px; background: #f8f8f8; border-left: 3px solid #999; margin: 8px 0; }
  .cap { font-size: 12px; color: #444; margin: 4px 0; }
  .swatches { display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0; }
  .swatch { display: flex; align-items: center; gap: 8px; }
  .chip { width: 32px; height: 32px; border-radius: 6px; border: 1px solid #ddd; }
  .hex { font-size: 12px; font-family: ui-monospace, monospace; }
  .prop { font-size: 10px; color: #888; }
  .chip-sm { display: inline-block; width: 14px; height: 14px; border-radius: 3px; margin-right: 4px; vertical-align: middle; border: 1px solid #ddd; }
  .objs { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
  .obj { display: inline-block; padding: 3px 8px; background: #eef; border-radius: 12px; font-size: 11px; }
  .obj em { font-style: normal; color: #666; margin-left: 4px; }
  .seg { display: flex; gap: 8px; padding: 4px 0; border-bottom: 1px solid #f5f5f5; font-size: 12px; }
  .seg .t { color: #888; font-family: ui-monospace, monospace; min-width: 130px; }
  .kf { padding: 8px; border: 1px solid #eee; border-radius: 6px; margin: 8px 0; }
  .kf .ts { color: #888; font-weight: normal; font-size: 11px; }
  .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e5e5e5; color: #999; font-size: 10px; text-align: center; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1>Universal Media Analyzer — Report</h1>
  <div class="meta">
    File: ${escapeHtml(report.file?.name || "—")} ·
    Type: ${escapeHtml(report.file?.mime || report.file?.format || "—")} ·
    Generated: ${escapeHtml(new Date().toLocaleString())}
  </div>

  <h2>Fast Metadata</h2>
  ${metaRows ? `<table><tbody>${metaRows}</tbody></table>` : `<p class="meta">No metadata extracted.</p>`}

  <h2>AI Analysis</h2>
  ${ai.caption ? `<h3>Caption</h3><div class="caption">${escapeHtml(ai.caption)}</div>` : ""}
  ${objects ? `<h3>Detected Objects</h3><div class="objs">${objects}</div>` : ""}
  ${ai.text ? `<h3>OCR Text</h3><div class="cap">${escapeHtml(ai.text)}</div>` : ""}
  ${colorSwatches ? `<h3>Dominant Colors</h3><div class="swatches">${colorSwatches}</div>` : ""}
  ${ai.transcript ? `<h3>Transcript</h3><div class="cap">${escapeHtml(ai.transcript)}</div>` : ""}
  ${segments ? `<h3>Segments</h3>${segments}` : ""}
  ${keyframes ? `<h3>Video Keyframes</h3>${keyframes}` : ""}
  ${!ai.caption && !objects && !ai.text && !colorSwatches && !ai.transcript && !segments && !keyframes ? `<p class="meta">No AI fields in this report.</p>` : ""}

  <div class="footer">
    Generated by Universal Media Analyzer · Local open-source models (BLIP / YOLOv8n / EasyOCR / faster-whisper)
  </div>
</body>
</html>`;
}

function formatTime(sec: number): string {
  if (typeof sec !== "number" || !isFinite(sec)) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
