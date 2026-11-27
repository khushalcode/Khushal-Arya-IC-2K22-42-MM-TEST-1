"use client";

import * as React from "react";

interface CurrentStageBarProps {
  stage: string;
  progress: number;
  status: string;
  deep: boolean;
}

/**
 * Compact one-line status bar with cyan-glow progress fill.
 */
export function CurrentStageBar({ stage, progress, status, deep }: CurrentStageBarProps) {
  const isDone = status === "completed";
  const isFailed = status === "failed";

  const dotColor = isFailed
    ? "bg-destructive"
    : isDone
      ? "bg-emerald-400"
      : "bg-accent pulse-dot";

  const label = isDone
    ? "completed"
    : isFailed
      ? "failed"
      : stage || status;

  return (
    <div className="flex items-center gap-3 rounded-lg glass px-3 py-2">
      <span className={`h-2 w-2 rounded-full shrink-0 ${dotColor} ${!isDone && !isFailed ? "shadow-[0_0_8px_rgba(34,211,238,0.7)]" : ""}`} />
      <span className="font-mono text-xs text-foreground/90 truncate flex-1">
        {label || "—"}
      </span>
      <div className="flex items-center gap-2 shrink-0">
        <div className="h-1 w-28 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-cyan-300 transition-all duration-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-muted-foreground tnum w-8 text-right">
          {progress}%
        </span>
      </div>
    </div>
  );
}
