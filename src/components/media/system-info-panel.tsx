"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ChevronUp, ChevronDown, Cpu, HardDrive, Clock, Hash, Server, Box, Zap } from "lucide-react";

interface SystemInfoPanelProps {
  expanded: boolean;
  onToggle: () => void;
  jobInfo: {
    jobId?: string;
    fileType?: string;
    deepAnalysis?: boolean;
    elapsedMs?: number;
    startedAt?: number | null;
    completedAt?: number | null;
    logCount?: number;
    error?: string | null;
  };
}

/**
 * Collapsible system info panel. Renders as a "View more" button that
 * expands to show job metadata, backend info, models used, and environment
 * details. Appears above the report card when expanded.
 */
export function SystemInfoPanel({ expanded, onToggle, jobInfo }: SystemInfoPanelProps) {
  return (
    <div className="rounded-lg glass overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.03] transition-colors"
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground/80 flex items-center gap-2">
          <span className="h-1 w-1 rounded-full bg-accent shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
          System Info
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
          {expanded ? "Hide" : "View more"}
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border p-4 space-y-4 animate-[log-in_0.2s_ease-out]">
          {/* Job details */}
          <InfoGroup title="Job" icon={<Hash className="h-3 w-3" />}>
            <InfoRow label="Job ID" value={jobInfo.jobId || "—"} mono />
            <InfoRow label="File type" value={jobInfo.fileType || "—"} />
            <InfoRow label="Mode" value={jobInfo.deepAnalysis ? "Deep analysis" : "Metadata only"} />
            <InfoRow label="Status" value={jobInfo.error ? "Failed" : "Completed"} />
            <InfoRow label="Log entries" value={String(jobInfo.logCount ?? 0)} mono />
          </InfoGroup>

          {/* Timing */}
          <InfoGroup title="Timing" icon={<Clock className="h-3 w-3" />}>
            <InfoRow label="Elapsed" value={formatElapsed(jobInfo.elapsedMs ?? 0)} mono />
            <InfoRow
              label="Started"
              value={jobInfo.startedAt ? new Date(jobInfo.startedAt).toLocaleTimeString() : "—"}
              mono
            />
            <InfoRow
              label="Completed"
              value={jobInfo.completedAt ? new Date(jobInfo.completedAt).toLocaleTimeString() : "—"}
              mono
            />
          </InfoGroup>

          {/* Backend */}
          <InfoGroup title="Backend" icon={<Server className="h-3 w-3" />}>
            <InfoRow label="Framework" value="FastAPI + uvicorn" mono />
            <InfoRow label="Workers" value="1 (in-process)" mono />
            <InfoRow label="Volume" value="/data (Railway persistent)" mono />
            <InfoRow label="CORS" value="configured" />
          </InfoGroup>

          {/* Models */}
          <InfoGroup title="Models" icon={<Box className="h-3 w-3" />}>
            <InfoRow label="Captioning" value="Salesforce/blip-image-captioning-base" mono />
            <InfoRow label="Detection" value="YOLOv8n (nano)" mono />
            <InfoRow label="OCR" value="EasyOCR (en)" mono />
            <InfoRow label="Speech" value="faster-whisper base · int8" mono />
            <InfoRow label="Colors" value="scikit-learn k-means (k=5)" mono />
          </InfoGroup>

          {/* Environment */}
          <InfoGroup title="Environment" icon={<Cpu className="h-3 w-3" />}>
            <InfoRow label="Device" value="CPU" mono />
            <InfoRow label="Torch" value="2.5.1+cpu" mono />
            <InfoRow label="Quantization" value="int8 (Whisper)" mono />
            <InfoRow label="VAD filter" value="enabled" />
            <InfoRow label="Cloud APIs" value="none — local only" />
          </InfoGroup>

          {/* Error if any */}
          {jobInfo.error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
              <div className="text-[10px] font-mono uppercase tracking-wider text-destructive mb-1">Error</div>
              <div className="text-xs font-mono text-destructive/90 break-words">{jobInfo.error}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InfoGroup({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-foreground/90 break-words", mono && "font-mono text-[11px]")}>{value}</span>
    </div>
  );
}

function formatElapsed(ms: number): string {
  if (!ms || ms < 0) return "0.0s";
  if (ms < 1000) return `${ms}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(2)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}m ${rem}s`;
}
