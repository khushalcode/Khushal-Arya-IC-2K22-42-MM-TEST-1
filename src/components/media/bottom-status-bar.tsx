"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Cpu } from "lucide-react";

interface BottomStatusBarProps {
  stage: string;
  status: string;
  fileType: string;
  deep: boolean;
  elapsedMs: number;
}

const MODEL_MAP: Record<string, { name: string; short: string }> = {
  queued:               { name: "scheduler",      short: "SCHED" },
  uploading:            { name: "i/o",            short: "I/O" },
  detecting_type:       { name: "magic-byte",     short: "MAGIC" },
  extracting_metadata:  { name: "metadata",       short: "META" },
  loading_blip:         { name: "blip-base",      short: "BLIP" },
  captioning:           { name: "blip-base",      short: "BLIP" },
  detecting_objects:    { name: "yolov8n",        short: "YOLO" },
  reading_text:         { name: "easyocr",        short: "OCR" },
  extracting_colors:    { name: "k-means",        short: "KMEANS" },
  loading_whisper:      { name: "whisper",        short: "WHISPER" },
  transcribing:         { name: "whisper",        short: "WHISPER" },
  extracting_keyframes: { name: "opencv",         short: "CV2" },
  analyzing_keyframes:  { name: "image ai",       short: "AI" },
  extracting_audio:     { name: "ffmpeg",         short: "FFMPEG" },
  composing_report:     { name: "composer",       short: "COMP" },
  completed:            { name: "idle",           short: "IDLE" },
  failed:               { name: "crashed",        short: "FAIL" },
};

const ALL_MODELS = [
  { name: "BLIP",    forCat: "image" },
  { name: "YOLO",    forCat: "image" },
  { name: "OCR",     forCat: "image" },
  { name: "KMEANS",  forCat: "image" },
  { name: "WHISPER", forCat: "audio" },
  { name: "CV2",     forCat: "video" },
  { name: "FFMPEG",  forCat: "video" },
];

export function BottomStatusBar({ stage, status, fileType, deep, elapsedMs }: BottomStatusBarProps) {
  const activeModel = MODEL_MAP[stage] ?? { name: "idle", short: "IDLE" };
  const isRunning = status === "running";
  const isFailed = status === "failed";
  const isDone = status === "completed";

  const visibleModels = React.useMemo(() => {
    if (!deep) {
      return [{ name: "MAGIC" }, { name: "META" }];
    }
    return ALL_MODELS.filter(
      (m) => m.forCat === fileType
        || (m.forCat === "image" && fileType === "video")
        || (m.forCat === "audio" && fileType === "video"),
    );
  }, [fileType, deep]);

  const activeIdx = visibleModels.findIndex((m) => m.name === activeModel.short);

  return (
    <footer className="border-t border-border glass-strong px-4 h-9 flex items-center shrink-0 z-20">
      <div className="flex items-center gap-3 text-[10.5px] font-mono w-full">
        {/* Status dot + label */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              isFailed ? "bg-destructive" : isDone ? "bg-emerald-400/80" : isRunning ? "bg-accent pulse-dot" : "bg-muted-foreground/40",
            )}
          />
          <span className={cn(
            "uppercase tracking-wider text-[9.5px]",
            isRunning ? "text-accent" : isFailed ? "text-destructive" : isDone ? "text-emerald-400/70" : "text-muted-foreground/60",
          )}>
            {isRunning ? "running" : isFailed ? "failed" : isDone ? "done" : "idle"}
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span className="text-muted-foreground/80">{activeModel.name}</span>
        </div>

        {/* Model pills — subtle, not glowy */}
        <div className="hidden md:flex items-center gap-1 overflow-x-auto log-scroll">
          {visibleModels.map((m, i) => {
            const isActive = isRunning && i === activeIdx;
            const isPast = isDone && i <= activeIdx;
            return (
              <span
                key={m.name}
                className={cn(
                  "px-1.5 py-0 rounded text-[9px] tracking-wider transition-colors",
                  isActive
                    ? "text-accent bg-accent/8"
                    : isPast
                      ? "text-emerald-400/50"
                      : "text-muted-foreground/40",
                )}
              >
                {m.name}
              </span>
            );
          })}
        </div>

        <div className="flex-1" />

        {/* Right — minimal */}
        <div className="flex items-center gap-3 shrink-0 text-muted-foreground/60">
          <span className="tnum">{formatElapsed(elapsedMs)}</span>
          <span className="hidden sm:inline h-3 w-px bg-border" />
          <span className="hidden sm:inline-flex items-center gap-1 text-[9.5px]">
            <Cpu className="h-2.5 w-2.5" />
            cpu
          </span>
        </div>
      </div>
    </footer>
  );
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
