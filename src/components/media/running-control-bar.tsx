"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Upload, ImageIcon, Music, Video, FileText, X } from "lucide-react";

interface RunningControlBarProps {
  file: File | null;
  stage: string;
  progress: number;
  status: string;
  elapsedMs: number;
  fileType: string;
  onCancel?: () => void;
}

function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function formatElapsed(ms: number): string {
  if (!ms || ms < 0) return "0.0s";
  if (ms < 1000) return `${ms}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}m${rem.toString().padStart(2, "0")}s`;
}

const STAGE_LABELS: Record<string, string> = {
  queued: "queued",
  uploading: "uploading",
  detecting_type: "detecting type",
  extracting_metadata: "extracting metadata",
  loading_blip: "loading BLIP",
  captioning: "captioning",
  detecting_objects: "detecting objects",
  reading_text: "reading text",
  extracting_colors: "extracting colors",
  loading_whisper: "loading whisper",
  transcribing: "transcribing",
  extracting_keyframes: "extracting keyframes",
  analyzing_keyframes: "analyzing keyframes",
  extracting_audio: "extracting audio",
  composing_report: "composing report",
  completed: "completed",
  failed: "failed",
  starting: "starting",
};

export function RunningControlBar({
  file,
  stage,
  progress,
  status,
  elapsedMs,
  fileType,
  onCancel,
}: RunningControlBarProps) {
  const Icon = fileType === "image" ? ImageIcon : fileType === "audio" ? Music : fileType === "video" ? Video : FileText;
  const stageLabel = STAGE_LABELS[stage] || stage || "working";
  const isFailed = status === "failed";
  const isDone = status === "completed";

  return (
    <div className="rounded-lg glass px-3.5 py-2.5 flex items-center gap-3">
      {/* File */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <span className="flex h-7 w-7 items-center justify-center rounded bg-accent/10 text-accent shrink-0">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <div className="text-[12px] font-medium truncate max-w-[180px]">
            {file?.name || "Analyzing"}
          </div>
          <div className="text-[10px] text-muted-foreground font-mono tnum">
            {file ? formatBytes(file.size) : "—"} · {fileType}
          </div>
        </div>
      </div>

      <div className="h-7 w-px bg-border shrink-0" />

      {/* Stage */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className={cn(
          "h-1.5 w-1.5 rounded-full",
          isFailed ? "bg-destructive" : isDone ? "bg-emerald-400/80" : "bg-accent pulse-dot",
        )} />
        <span className="text-[11px] font-mono text-foreground/85">{stageLabel}</span>
      </div>

      {/* Progress */}
      <div className="flex-1 flex items-center gap-2 min-w-0">
        <div className="h-1 flex-1 rounded-full bg-white/[0.04] overflow-hidden">
          <div
            className="h-full bg-accent/80 transition-all duration-300"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-muted-foreground tnum w-8 text-right shrink-0">
          {progress}%
        </span>
      </div>

      <div className="hidden sm:block h-7 w-px bg-border shrink-0" />

      {/* Elapsed */}
      <div className="hidden sm:flex items-center gap-1 text-[10.5px] font-mono text-muted-foreground shrink-0">
        <span className="tnum">{formatElapsed(elapsedMs)}</span>
      </div>

      {onCancel && !isDone && (
        <button
          onClick={onCancel}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
          aria-label="Cancel"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
