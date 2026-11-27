"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Check, X, Loader2 } from "lucide-react";
import type { MediaCategory, StageDef } from "@/lib/analyzer-types";
import { stagesFor } from "@/lib/analyzer-types";

type StageState = "pending" | "active" | "done" | "failed" | "skipped";

interface StageTimelineProps {
  category: MediaCategory;
  deep: boolean;
  currentStage: string;
  jobStatus: string;
}

export function StageTimeline({ category, deep, currentStage, jobStatus }: StageTimelineProps) {
  const stages = React.useMemo(
    () => stagesFor(category, deep),
    [category, deep],
  );

  const currentIndex = Math.max(
    0,
    stages.findIndex((s) => s.key === currentStage),
  );

  function stateOf(stage: StageDef, idx: number): StageState {
    if (jobStatus === "failed" && idx === currentIndex) return "failed";
    if (jobStatus === "failed" && idx > currentIndex) return "skipped";
    if (jobStatus === "completed") return idx <= stages.length - 1 ? "done" : "pending";
    if (idx < currentIndex) return "done";
    if (idx === currentIndex) {
      if (jobStatus === "queued") return "pending";
      if (currentStage === "completed") return "done";
      return "active";
    }
    return "pending";
  }

  return (
    <ol
      className="flex items-stretch gap-0 overflow-x-auto log-scroll pb-0.5"
      aria-label="Pipeline stages"
    >
      {stages.map((stage, idx) => {
        const st = stateOf(stage, idx);
        return (
          <React.Fragment key={stage.key}>
            <li className="flex flex-col items-center min-w-[80px]">
              <div className="flex items-center gap-1">
                <StageDot state={st} />
                {idx < stages.length - 1 && (
                  <Connector state={st} next={stateOf(stages[idx + 1], idx + 1)} />
                )}
              </div>
              <span
                className={cn(
                  "mt-1 text-[9px] uppercase tracking-wider whitespace-nowrap font-mono",
                  st === "active" && "text-accent",
                  st === "done" && "text-foreground/60",
                  st === "failed" && "text-destructive",
                  st === "pending" && "text-muted-foreground/50",
                  st === "skipped" && "text-muted-foreground/25 line-through",
                )}
              >
                {stage.label}
              </span>
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

function StageDot({ state }: { state: StageState }) {
  if (state === "done") {
    return (
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent/15 border border-accent/40 text-accent">
        <Check className="h-2.5 w-2.5" strokeWidth={3} />
      </span>
    );
  }
  if (state === "active") {
    return (
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Loader2 className="h-2.5 w-2.5 animate-spin" />
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-destructive/15 border border-destructive/40 text-destructive">
        <X className="h-2.5 w-2.5" strokeWidth={3} />
      </span>
    );
  }
  if (state === "skipped") {
    return <span className="h-4 w-4 rounded-full border border-dashed border-muted-foreground/25" />;
  }
  return <span className="h-4 w-4 rounded-full border border-border bg-white/[0.01]" />;
}

function Connector({ state, next }: { state: StageState; next: StageState }) {
  const filled = state === "done" || state === "active";
  return (
    <span
      className={cn(
        "h-px w-5 transition-colors duration-300",
        filled ? "bg-accent/50" : "bg-border",
        next === "skipped" && "bg-muted-foreground/15",
      )}
    />
  );
}
