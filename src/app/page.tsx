"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import {
  Sparkles,
  FileJson,
  FileText,
  RotateCcw,
  Zap,
  Brain,
  AlertTriangle,
  Server,
  Terminal,
  PanelRightOpen,
  Layers,
  ShieldCheck,
  Settings,
  ScanLine,
  FileBarChart,
} from "lucide-react";

import { BackgroundFX } from "@/components/media/background-fx";
import { UploadZone } from "@/components/media/upload-zone";
import { StageTimeline } from "@/components/media/stage-timeline";
import { LiveLogConsole } from "@/components/media/live-log";
import { ReportCard } from "@/components/media/report-card";
import { BottomStatusBar } from "@/components/media/bottom-status-bar";
import { RunningControlBar } from "@/components/media/running-control-bar";
import { SystemInfoPanel } from "@/components/media/system-info-panel";
import {
  analyzeFile,
  AnalyzerError,
  buildExportJson,
  exportReportAsPdf,
  getApiBaseUrl,
} from "@/lib/analyzer-client";
import type { LogEntry, MediaCategory, ReportPayload } from "@/lib/analyzer-types";

type Phase = "idle" | "running" | "done" | "failed";

export default function Home() {
  const [file, setFile] = React.useState<File | null>(null);
  const [deepAnalysis, setDeepAnalysis] = React.useState<boolean>(true);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [progress, setProgress] = React.useState<number>(0);
  const [stage, setStage] = React.useState<string>("");
  const [status, setStatus] = React.useState<string>("queued");
  const [error, setError] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const [report, setReport] = React.useState<ReportPayload | null>(null);
  const [rightTab, setRightTab] = React.useState<"log" | "report">("log");
  const [startedAt, setStartedAt] = React.useState<number | null>(null);
  const [completedAt, setCompletedAt] = React.useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = React.useState<number>(0);
  const [jobId, setJobId] = React.useState<string>("");
  const [sysInfoExpanded, setSysInfoExpanded] = React.useState<boolean>(false);
  const workspaceRef = React.useRef<HTMLDivElement>(null);

  const apiBase = getApiBaseUrl();
  const backendConfigured = !!apiBase;

  // Elapsed timer — ticks every 100ms while running
  React.useEffect(() => {
    if (phase !== "running" || !startedAt) return;
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => clearInterval(interval);
  }, [phase, startedAt]);

  const category: MediaCategory = React.useMemo(() => {
    if (file?.type.startsWith("image/")) return "image";
    if (file?.type.startsWith("audio/")) return "audio";
    if (file?.type.startsWith("video/")) return "video";
    if (report?.file?.mime?.startsWith("image/")) return "image";
    if (report?.file?.mime?.startsWith("audio/")) return "audio";
    if (report?.file?.mime?.startsWith("video/")) return "video";
    return "unknown";
  }, [file, report]);

  function reset() {
    setFile(null);
    setPhase("idle");
    setProgress(0);
    setStage("");
    setStatus("queued");
    setError(null);
    setLogs([]);
    setReport(null);
    setRightTab("log");
    setStartedAt(null);
    setCompletedAt(null);
    setElapsedMs(0);
    setJobId("");
    setSysInfoExpanded(false);
  }

  function handleViewMore() {
    setSysInfoExpanded((v) => !v);
    // Scroll to top of workspace so the expanded panel is visible
    setTimeout(() => {
      workspaceRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
  }

  async function handleAnalyze() {
    if (!file) {
      toast.error("Please select a file to analyze.");
      return;
    }
    if (!backendConfigured) {
      toast.error("Backend not configured.");
      return;
    }
    setPhase("running");
    setProgress(0);
    setStage("queued");
    setStatus("queued");
    setError(null);
    setLogs([]);
    setReport(null);
    setRightTab("log");
    setStartedAt(Date.now());
    setCompletedAt(null);
    setElapsedMs(0);
    setSysInfoExpanded(false);

    try {
      const result = await analyzeFile(file, deepAnalysis, {
        onLog: (entry) => setLogs((prev) => [...prev, entry]),
        onStatus: (st, pct, stageName) => {
          setStatus(st);
          if (pct > 0) setProgress(pct);
          if (stageName) setStage(stageName);
        },
        onFinal: (st) => setStatus(st),
        onError: () => {},
      });
      setReport(result);
      setPhase("done");
      setStatus("completed");
      setProgress(100);
      setRightTab("report");
      setCompletedAt(Date.now());
      setElapsedMs(Date.now() - (startedAt ?? Date.now()));
      toast.success(deepAnalysis ? "Deep analysis complete." : "Metadata extraction complete.");
    } catch (e: unknown) {
      const msg = e instanceof AnalyzerError ? e.message : e instanceof Error ? e.message : "Unknown error";
      setError(msg);
      setPhase("failed");
      setStatus("failed");
      setCompletedAt(Date.now());
      setElapsedMs(Date.now() - (startedAt ?? Date.now()));
      toast.error(msg);
    }
  }

  function handleExportJson() {
    if (!report) return;
    const json = buildExportJson(report);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (report.file?.name || "report").replace(/[^a-z0-9._-]/gi, "_");
    a.download = `${safeName}.analysis.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("JSON downloaded.");
  }

  function handleExportPdf() {
    if (!report) return;
    exportReportAsPdf(report);
    toast.success("Opening print dialog… choose 'Save as PDF'.");
  }

  const isRunning = phase === "running";

  return (
    <div className="relative min-h-screen flex flex-col">
      <BackgroundFX />

      <Toaster richColors closeButton position="top-right" toastOptions={{
        style: {
          background: "rgba(15, 15, 18, 0.95)",
          border: "1px solid rgba(34, 211, 238, 0.3)",
          color: "#e8e9ea",
          backdropFilter: "blur(20px)",
        },
      }} />

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Top bar — minimal, refined */}
        <header className="border-b border-border glass-strong sticky top-0 z-30">
          <div className="px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/10 border border-accent/25 text-accent">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="font-medium text-[13px] tracking-tight">
                Universal Media Analyzer
              </span>
              <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground/70 ml-0.5">
                v1.3
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden md:inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
                <ShieldCheck className="h-3 w-3 text-accent/70" />
                local models only
              </span>
              <span className="hidden sm:inline h-3 w-px bg-border" />
              {backendConfigured ? (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
                  online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-destructive">
                  <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                  offline
                </span>
              )}
              <button
                className="h-7 w-7 inline-flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-colors"
                aria-label="Settings"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Backend not configured banner */}
        {!backendConfigured && (
          <div className="border-b border-amber-500/30 bg-amber-500/[0.08] px-4 sm:px-6 py-2.5 relative z-10">
            <div className="flex items-start gap-2.5 text-xs text-amber-300">
              <Server className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <div>
                Set <code className="font-mono bg-amber-500/15 px-1 rounded">NEXT_PUBLIC_API_BASE_URL</code> in your
                Vercel environment to your Railway backend URL (e.g.{" "}
                <code className="font-mono bg-amber-500/15 px-1 rounded">https://your-app.up.railway.app</code>).
                See README for two-service deployment.
              </div>
            </div>
          </div>
        )}

        {/* Main area — layout shifts based on phase.
            Running state: overflow-hidden so everything fits in one viewport.
            Idle/Done state: overflow-y-auto so user can scroll to view more. */}
        <div
          ref={workspaceRef}
          className={`flex-1 min-h-0 ${isRunning ? "overflow-hidden" : "overflow-y-auto"} log-scroll`}
        >
          {isRunning ? (
            /* ============ RUNNING LAYOUT ============
               Sidebar becomes a compact centered control bar at top.
               Workspace fills the rest with stage timeline + log console.
               Everything fits in one viewport — no scroll needed. */
            <div className="flex flex-col h-full min-h-0 p-4 sm:p-6 gap-3">
              {/* Centered control bar (the "sidebar" moved to middle) */}
              <div className="max-w-4xl mx-auto w-full shrink-0">
                <RunningControlBar
                  file={file}
                  stage={stage}
                  progress={progress}
                  status={status}
                  elapsedMs={elapsedMs}
                  fileType={category}
                />
              </div>

              {/* Stage timeline */}
              {deepAnalysis && (
                <div className="max-w-4xl mx-auto w-full rounded-lg glass px-4 py-2.5 shrink-0">
                  <StageTimeline
                    category={category}
                    deep={deepAnalysis}
                    currentStage={stage}
                    jobStatus={status}
                  />
                </div>
              )}

              {/* Live log console — fills remaining space, no scroll on outer */}
              <div className="flex-1 min-h-0 max-w-4xl mx-auto w-full">
                <LiveLogConsole
                  entries={logs}
                  isStreaming={isRunning}
                  jobStatus={status}
                />
              </div>
            </div>
          ) : phase === "idle" ? (
            /* ============ IDLE LAYOUT ============
               Sidebar on left, workspace on right. */
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] min-h-full">
              <Sidebar
                file={file}
                setFile={setFile}
                deepAnalysis={deepAnalysis}
                setDeepAnalysis={setDeepAnalysis}
                onAnalyze={handleAnalyze}
                onReset={reset}
                phase={phase}
                isRunning={isRunning}
                backendConfigured={backendConfigured}
              />
              <main className="min-w-0 flex flex-col">
                <IdleState />
              </main>
            </div>
          ) : (
            /* ============ DONE / FAILED LAYOUT ============
               Sidebar back on left. Workspace shows report + system info.
               "View more" expands system info panel above the report. */
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] min-h-full">
              <Sidebar
                file={file}
                setFile={setFile}
                deepAnalysis={deepAnalysis}
                setDeepAnalysis={setDeepAnalysis}
                onAnalyze={handleAnalyze}
                onReset={reset}
                phase={phase}
                isRunning={isRunning}
                backendConfigured={backendConfigured}
              />
              <main className="min-w-0 flex flex-col">
                <div className="p-4 sm:p-6 space-y-4">
                  {/* System info panel (expandable) */}
                  <SystemInfoPanel
                    expanded={sysInfoExpanded}
                    onToggle={handleViewMore}
                    jobInfo={{
                      jobId,
                      fileType: category,
                      deepAnalysis,
                      elapsedMs,
                      startedAt,
                      completedAt,
                      logCount: logs.length,
                      error,
                    }}
                  />

                  {/* Error */}
                  {phase === "failed" && error && (
                    <Alert variant="destructive" className="py-2">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle className="text-xs">Analysis failed</AlertTitle>
                      <AlertDescription className="text-xs mt-0.5">{error}</AlertDescription>
                    </Alert>
                  )}

                  {/* Tab switcher + export */}
                  {phase === "done" && report && (
                    <div className="flex items-center gap-2 border-b border-border">
                      <TabButton
                        active={rightTab === "log"}
                        onClick={() => setRightTab("log")}
                        icon={<Terminal className="h-3.5 w-3.5" />}
                        label="Process log"
                      />
                      <TabButton
                        active={rightTab === "report"}
                        onClick={() => setRightTab("report")}
                        icon={<FileText className="h-3.5 w-3.5" />}
                        label="Report"
                      />
                      <div className="flex-1" />
                      <div className="flex items-center gap-1.5 pb-1.5">
                        <Button variant="outline" size="sm" onClick={handleExportJson} className="gap-1.5 h-7 text-xs bg-white/[0.03] border-border hover:bg-accent/10 hover:border-accent/40 hover:text-accent">
                          <FileJson className="h-3 w-3" />
                          JSON
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleExportPdf} className="gap-1.5 h-7 text-xs bg-white/[0.03] border-border hover:bg-accent/10 hover:border-accent/40 hover:text-accent">
                          <FileText className="h-3 w-3" />
                          PDF
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Content: log or report */}
                  {phase === "done" && report && (
                    <div className="min-h-0">
                      {rightTab === "log" ? (
                        <div className="h-[60vh]">
                          <LiveLogConsole entries={logs} isStreaming={false} jobStatus="completed" />
                        </div>
                      ) : (
                        <ReportCard report={report} />
                      )}
                    </div>
                  )}

                  {phase === "failed" && (
                    <div className="h-[60vh]">
                      <LiveLogConsole entries={logs} isStreaming={false} jobStatus="failed" />
                    </div>
                  )}
                </div>
              </main>
            </div>
          )}
        </div>

        {/* Bottom status bar — always visible */}
        <BottomStatusBar
          stage={stage}
          status={status}
          fileType={category}
          deep={deepAnalysis}
          elapsedMs={elapsedMs}
        />
      </div>
    </div>
  );
}

// ============ Sidebar (used in idle + done states) ============

function Sidebar({
  file,
  setFile,
  deepAnalysis,
  setDeepAnalysis,
  onAnalyze,
  onReset,
  phase,
  isRunning,
  backendConfigured,
}: {
  file: File | null;
  setFile: (f: File | null) => void;
  deepAnalysis: boolean;
  setDeepAnalysis: (v: boolean) => void;
  onAnalyze: () => void;
  onReset: () => void;
  phase: Phase;
  isRunning: boolean;
  backendConfigured: boolean;
}) {
  return (
    <aside className="border-r border-border glass relative">
      <div className="p-5 space-y-5 lg:h-[calc(100vh-48px-37px)] lg:overflow-y-auto log-scroll">
        {/* Title block — refined, smaller, no oversized serif */}
        <div>
          <h2 className="text-[15px] font-medium leading-tight tracking-tight">
            Drop a file. Watch it think.
          </h2>
          <p className="text-[11px] text-muted-foreground mt-1.5 leading-relaxed">
            Local open-source models run on a CPU backend. Every step streams live —
            model loads, inference, detections, transcripts.
          </p>
        </div>

        {/* Upload */}
        <div className="space-y-1.5">
          <SectionLabel num="1" text="Source" />
          <UploadZone
            file={file}
            onFileSelected={setFile}
            disabled={isRunning}
          />
        </div>

        {/* Analysis depth */}
        <div className="space-y-1.5">
          <SectionLabel num="2" text="Depth" />
          <div className="rounded-lg glass p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <Label htmlFor="deep-toggle" className="text-[13px] font-medium cursor-pointer flex items-center gap-1.5">
                  <Brain className="h-3.5 w-3.5 text-accent" />
                  Deep analysis
                </Label>
                <p className="text-[10.5px] text-muted-foreground mt-1 leading-snug">
                  {deepAnalysis
                    ? "BLIP · YOLO · OCR · colors · Whisper"
                    : "Metadata only — dimensions, codec, EXIF, tags"}
                </p>
              </div>
              <Switch
                id="deep-toggle"
                checked={deepAnalysis}
                onCheckedChange={setDeepAnalysis}
                disabled={isRunning}
              />
            </div>
          </div>
        </div>

        {/* Run button */}
        <div className="space-y-1.5">
          <SectionLabel num="3" text="Run" />
          <Button
            onClick={onAnalyze}
            disabled={!file || isRunning || !backendConfigured}
            className="w-full gap-2 font-medium bg-accent text-accent-foreground hover:bg-accent/90 border border-accent/30"
            size="lg"
          >
            {isRunning ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-accent-foreground pulse-dot" />
                Analyzing
              </>
            ) : deepAnalysis ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Run deep analysis
              </>
            ) : (
              <>
                <Zap className="h-3.5 w-3.5" />
                Extract metadata
              </>
            )}
          </Button>
          {(phase === "done" || phase === "failed") && (
            <Button variant="ghost" onClick={onReset} className="w-full gap-1.5 text-[11px] h-7" size="sm">
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          )}
        </div>

        {/* Models — compact list, no decorative bullets */}
        <div className="space-y-1.5 pt-1">
          <SectionLabel text="Pipeline" />
          <ul className="space-y-0.5 text-[11px] font-mono">
            <ModelRow name="BLIP-base" role="caption" />
            <ModelRow name="YOLOv8n" role="detect" />
            <ModelRow name="EasyOCR" role="ocr" />
            <ModelRow name="faster-whisper" role="speech" />
            <ModelRow name="scikit-learn" role="k-means" />
          </ul>
        </div>

        {/* Footer credit — subtle */}
        <div className="pt-3 mt-1 border-t border-border text-[10px] text-muted-foreground/70 leading-relaxed">
          <p>
            FastAPI · Next.js · open-source models. Weights cached on a Railway volume —
            no data leaves your backend.
          </p>
          <p className="mt-1.5 font-mono text-accent/60">
            CPU · int8 · VAD-filtered
          </p>
        </div>
      </div>
    </aside>
  );
}

function SectionLabel({ num, text }: { num?: string; text: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {num && (
        <span className="font-mono text-[9px] text-muted-foreground/50 tnum">
          {num}
        </span>
      )}
      <span className="text-[9.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">
        {text}
      </span>
    </div>
  );
}

function ModelRow({ name, role }: { name: string; role: string }) {
  return (
    <li className="flex items-center justify-between text-[11px] py-0.5">
      <span className="text-foreground/75">{name}</span>
      <span className="text-muted-foreground/60 text-[10px]">{role}</span>
    </li>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      data-active={active}
      className={`tab-underline inline-flex items-center gap-1.5 px-3 py-2 text-xs border-b-2 -mb-px transition-colors ${
        active
          ? "border-accent text-accent"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function IdleState() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-5 relative">
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="h-40 w-40 rounded-full bg-accent/[0.06] blur-3xl" />
        </span>
        <div className="relative inline-flex items-center justify-center h-12 w-12 rounded-full border border-border bg-white/[0.02]">
          <PanelRightOpen className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="relative">
          <h3 className="text-base font-medium tracking-tight mb-1.5">Workspace</h3>
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Drop a file in the sidebar and run an analysis. The backend pipeline
            streams its progress here in real time — model loads, inference steps,
            detected objects.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-2 text-left pt-2">
          <IdleHint icon={<ScanLine className="h-3.5 w-3.5" />} title="Detect" desc="magic-byte sniffing" />
          <IdleHint icon={<FileBarChart className="h-3.5 w-3.5" />} title="Extract" desc="container metadata" />
          <IdleHint icon={<Brain className="h-3.5 w-3.5" />} title="Infer" desc="BLIP · YOLO · Whisper" />
        </div>
      </div>
    </div>
  );
}

function IdleHint({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="rounded-lg glass glass-hover p-2.5 transition-all">
      <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-accent/8 text-accent/80 mb-1.5">
        {icon}
      </span>
      <div className="text-[11px] font-medium">{title}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight font-mono">{desc}</div>
    </div>
  );
}
