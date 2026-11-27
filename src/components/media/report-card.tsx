"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText,
  Image as ImageIcon,
  Music,
  Video,
  Sparkles,
  Type,
  Palette,
  Boxes,
  Mic,
  Film,
} from "lucide-react";
import type { ReportPayload } from "@/lib/analyzer-types";

interface ReportCardProps {
  report: ReportPayload;
}

export function ReportCard({ report }: ReportCardProps) {
  const cat: "image" | "audio" | "video" | "unknown" =
    (report.file?.mime?.split("/")?.[0] as any) ||
    (report.file?.format as any) ||
    "unknown";

  const CatIcon = cat === "image" ? ImageIcon : cat === "audio" ? Music : cat === "video" ? Video : FileText;

  return (
    <div className="rounded-lg glass overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded bg-accent/8 text-accent shrink-0">
          <CatIcon className="h-3.5 w-3.5" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-medium truncate">{report.file?.name || "Analyzed file"}</div>
          <div className="text-[10.5px] text-muted-foreground font-mono mt-0.5">
            {report.file?.mime || report.file?.format || "unknown type"}
          </div>
        </div>
        {report.ai?.caption && (
          <Badge variant="outline" className="font-normal text-[9.5px] border-accent/25 text-accent bg-accent/5 h-5">
            <Sparkles className="h-2.5 w-2.5 mr-1" />
            captioned
          </Badge>
        )}
      </div>

      {/* Body */}
      <div className="p-4 space-y-5 max-h-[70vh] overflow-y-auto log-scroll">
        <AiSections report={report} />
        <MetadataSection metadata={report.metadata || {}} />
      </div>
    </div>
  );
}

function AiSections({ report }: { report: ReportPayload }) {
  const ai = report.ai || {};
  const cat = (report.file?.mime?.split("/")?.[0] as string) || "unknown";

  const hasImageFields = ai.caption || (ai.objects && ai.objects.length > 0) || ai.text || (ai.dominant_colors && ai.dominant_colors.length > 0);
  const hasAudioFields = ai.transcript || (ai.segments && ai.segments.length > 0);
  const hasVideoFields = (ai.keyframes && ai.keyframes.length > 0) || ai.transcript;

  if (!hasImageFields && !hasAudioFields && !hasVideoFields) {
    if (ai.error || ai.note) {
      return (
        <Section title="AI Analysis">
          <div className="text-sm text-muted-foreground">
            {ai.error && <div className="text-destructive">{ai.error}</div>}
            {ai.note && <div>{ai.note}</div>}
          </div>
        </Section>
      );
    }
    return null;
  }

  return (
    <div className="space-y-6">
      {cat === "image" && hasImageFields && <ImageAiSection ai={ai} />}
      {cat === "audio" && hasAudioFields && <AudioAiSection ai={ai} />}
      {cat === "video" && hasVideoFields && <VideoAiSection ai={ai} />}
    </div>
  );
}

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-[10px] font-medium uppercase tracking-[0.08em] text-foreground/70">
          {title}
        </h3>
        {hint && <span className="text-[10px] text-muted-foreground/60 font-mono">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function ImageAiSection({ ai }: { ai: any }) {
  return (
    <div className="space-y-5">
      {ai.caption && (
        <Section title="Caption" hint="BLIP-base">
          <div className="text-[13px] bg-white/[0.025] border-l-2 border-accent/50 px-3 py-2 rounded-r leading-snug text-foreground/90">
            {ai.caption}
          </div>
        </Section>
      )}

      {ai.objects && ai.objects.length > 0 && (
        <Section title="Detected Objects" hint={`${ai.objects.length}`}>
          <div className="flex flex-wrap gap-1">
            {ai.objects.map((o: any, i: number) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-white/[0.02] px-2 py-0.5 text-[11px]"
              >
                {o.label}
                {typeof o.confidence === "number" && (
                  <span className="text-muted-foreground font-mono tnum text-[9.5px]">
                    {Math.round(o.confidence * 100)}%
                  </span>
                )}
              </span>
            ))}
          </div>
        </Section>
      )}

      {ai.text && (
        <Section title="OCR Text" hint="EasyOCR">
          <div className="text-[11px] bg-white/[0.02] px-3 py-2 rounded font-mono whitespace-pre-wrap break-words border border-border">
            {ai.text}
          </div>
        </Section>
      )}

      {ai.dominant_colors && ai.dominant_colors.length > 0 && (
        <Section title="Dominant Colors" hint="k-means">
          <div className="flex flex-wrap gap-3">
            {ai.dominant_colors.map((c: any, i: number) => (
              <div key={i} className="flex items-center gap-2">
                <div
                  className="h-8 w-8 rounded border border-border"
                  style={{ background: c.hex }}
                  title={c.hex}
                />
                <div className="text-[10.5px]">
                  <div className="font-mono">{c.hex}</div>
                  <div className="text-muted-foreground tnum">{Math.round((c.proportion || 0) * 100)}%</div>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function AudioAiSection({ ai }: { ai: any }) {
  return (
    <div className="space-y-5">
      {ai.transcript && (
        <Section title="Transcript" hint={`faster-whisper · ${ai.language || "auto"}`}>
          <div className="text-sm bg-white/[0.03] border border-border px-3 py-2.5 rounded leading-relaxed">
            {ai.transcript}
          </div>
        </Section>
      )}

      {ai.segments && ai.segments.length > 0 && (
        <Section title="Segments" hint={`${ai.segments.length}`}>
          <ScrollArea className="max-h-72 rounded border border-border">
            <div className="divide-y divide-border">
              {ai.segments.map((s: any, i: number) => (
                <div key={i} className="flex gap-3 px-3 py-1.5 text-xs hover:bg-white/[0.03]">
                  <span className="font-mono text-accent/80 tnum shrink-0 w-24">
                    {formatTime(s.start)} → {formatTime(s.end)}
                  </span>
                  <span className="flex-1">{s.text}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Section>
      )}
    </div>
  );
}

function VideoAiSection({ ai }: { ai: any }) {
  return (
    <div className="space-y-5">
      {ai.transcript && (
        <Section title="Audio Transcript" hint={`faster-whisper · ${ai.language || "auto"}`}>
          <div className="text-sm bg-white/[0.03] border border-border px-3 py-2.5 rounded leading-relaxed">
            {ai.transcript}
          </div>
        </Section>
      )}

      {ai.keyframes && ai.keyframes.length > 0 && (
        <Section title="Keyframe Analysis" hint={`${ai.keyframes.length} frames`}>
          <div className="space-y-2">
            {ai.keyframes.map((kf: any, i: number) => (
              <div key={i} className="border border-border rounded p-2.5 space-y-1.5 bg-white/[0.02]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold">Frame {i + 1}</h4>
                  <span className="text-[11px] text-accent/80 font-mono tnum">@ {formatTime(kf.timestamp_sec)}</span>
                </div>
                {kf.caption && (
                  <div className="text-xs italic text-foreground/80 font-serif bg-accent/[0.05] border-l-2 border-accent/50 px-2 py-1 rounded-r">
                    {kf.caption}
                  </div>
                )}
                {kf.dominant_colors && kf.dominant_colors.length > 0 && (
                  <div className="flex gap-1">
                    {kf.dominant_colors.slice(0, 6).map((c: any, j: number) => (
                      <div
                        key={j}
                        className="h-3.5 w-3.5 rounded border border-border"
                        style={{ background: c.hex }}
                        title={c.hex}
                      />
                    ))}
                  </div>
                )}
                {kf.objects && kf.objects.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {kf.objects.slice(0, 8).map((o: any, j: number) => (
                      <span key={j} className="text-[10px] px-1.5 py-0 bg-white/[0.04] rounded border border-border">
                        {o.label}
                      </span>
                    ))}
                  </div>
                )}
                {kf.text && (
                  <div className="text-[11px] font-mono text-muted-foreground">OCR: {kf.text}</div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function MetadataSection({ metadata }: { metadata: Record<string, unknown> }) {
  const entries = Object.entries(metadata).filter(
    ([k]) => !k.startsWith("_") && !k.endsWith("_error"),
  );
  if (entries.length === 0) return null;

  return (
    <Section title="Technical Metadata" hint={`${entries.length} fields · click to copy`}>
      <div className="rounded border border-border overflow-hidden">
        <div className="divide-y divide-border">
          {entries.map(([k, v]) => (
            <MetadataRow key={k} k={k} v={v} />
          ))}
        </div>
      </div>
    </Section>
  );
}

function MetadataRow({ k, v }: { k: string; v: unknown }) {
  const [copied, setCopied] = React.useState(false);
  const displayValue = typeof v === "object" && v !== null
    ? JSON.stringify(v, null, 2)
    : String(v ?? "");

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(displayValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API might not be available
    }
  }

  return (
    <div className="group grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-1 sm:gap-3 px-3 py-1.5 text-xs hover:bg-white/[0.03] transition-colors">
      <div className="font-medium text-muted-foreground flex items-center gap-1.5">
        {k}
      </div>
      <div className="flex items-start gap-2 min-w-0">
        <div className="font-mono break-words leading-relaxed flex-1 min-w-0">
          {displayValue}
        </div>
        <button
          onClick={handleCopy}
          className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-accent hover:bg-accent/10"
          aria-label={`Copy ${k}`}
          title="Copy to clipboard"
        >
          {copied ? (
            <svg className="h-3 w-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

function formatTime(sec: number): string {
  if (typeof sec !== "number" || !isFinite(sec)) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
