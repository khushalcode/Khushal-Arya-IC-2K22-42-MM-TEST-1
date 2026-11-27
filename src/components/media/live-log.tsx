"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { LogEntry, LogLevel } from "@/lib/analyzer-types";

interface LiveLogConsoleProps {
  entries: LogEntry[];
  isStreaming: boolean;
  jobStatus: string;
}

export function LiveLogConsole({ entries, isStreaming, jobStatus }: LiveLogConsoleProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = React.useState(true);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAutoScroll(atBottom);
  }

  React.useEffect(() => {
    if (!autoScroll) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [entries, autoScroll]);

  const isDone = jobStatus === "completed" || jobStatus === "failed";

  return (
    <div className="relative flex h-full flex-col rounded-lg glass overflow-hidden">
      {/* Console header — minimal, no traffic lights */}
      <div className="flex items-center justify-between border-b border-border px-3 h-7 shrink-0">
        <span className="font-mono text-[10.5px] text-muted-foreground/70">
          pipeline.log
        </span>
        <div className="flex items-center gap-2">
          {isStreaming && !isDone && (
            <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-accent uppercase tracking-wider">
              <span className="h-1 w-1 rounded-full bg-accent pulse-dot" />
              live
            </span>
          )}
          {isDone && (
            <span
              className={cn(
                "text-[9.5px] font-mono uppercase tracking-wider",
                jobStatus === "completed" ? "text-emerald-400/80" : "text-destructive/80",
              )}
            >
              {jobStatus === "completed" ? "done" : "failed"}
            </span>
          )}
          <span className="text-[9.5px] font-mono text-muted-foreground/50 tnum">
            {entries.length}
          </span>
        </div>
      </div>

      {/* Log content */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="log-scroll flex-1 overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-[1.7]"
        style={{ minHeight: 200 }}
      >
        {entries.length === 0 ? (
          <div className="text-muted-foreground/50 italic text-[11px]">
            <span className="text-accent/60">$</span> waiting for backend…
          </div>
        ) : (
          entries.map((e, i) => <LogLine key={i} entry={e} />)
        )}
      </div>

      {/* Jump to bottom */}
      {!autoScroll && entries.length > 0 && (
        <button
          onClick={() => {
            setAutoScroll(true);
            const el = scrollRef.current;
            if (el) el.scrollTop = el.scrollHeight;
          }}
          className="absolute bottom-2 right-3 rounded border border-border bg-card px-2 py-0.5 text-[10px] font-mono text-muted-foreground hover:text-accent hover:border-accent/30 transition-colors"
        >
          ↓ latest
        </button>
      )}
    </div>
  );
}

function LogLine({ entry }: { entry: LogEntry }) {
  const time = formatTimestamp(entry.ts);
  const levelColor = LEVEL_COLORS[entry.level] ?? LEVEL_COLORS.info;

  return (
    <div className="log-line-in flex gap-2.5 hover:bg-white/[0.02] -mx-1 px-1 rounded">
      <span className="text-muted-foreground/50 tnum shrink-0 select-none text-[10.5px]">
        {time}
      </span>
      <span className={cn("shrink-0 select-none w-[52px] uppercase text-[9.5px] mt-px tracking-wider", levelColor)}>
        {entry.level}
      </span>
      <span className="shrink-0 text-muted-foreground/40 select-none hidden md:inline w-[120px] truncate text-[10.5px]">
        {entry.stage}
      </span>
      <span className="text-foreground/85 break-words min-w-0 flex-1">
        {entry.msg}
      </span>
    </div>
  );
}

const LEVEL_COLORS: Record<LogLevel, string> = {
  info: "text-sky-300/60",
  success: "text-emerald-300/80",
  warn: "text-amber-300/70",
  error: "text-destructive/90",
};

function formatTimestamp(unixSec: number): string {
  if (!unixSec) return "--:--:--";
  const d = new Date(unixSec * 1000);
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  const s = d.getSeconds().toString().padStart(2, "0");
  const ms = Math.floor(d.getMilliseconds() / 100);
  return `${h}:${m}:${s}.${ms}`;
}
