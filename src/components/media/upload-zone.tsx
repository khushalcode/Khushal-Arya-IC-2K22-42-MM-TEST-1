"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Upload, ImageIcon, Music, Video, X, FileText } from "lucide-react";

interface UploadZoneProps {
  file: File | null;
  onFileSelected: (file: File | null) => void;
  disabled?: boolean;
}

const ACCEPTED = "image/*,audio/*,video/*";

function categoryOf(file: File | null): "image" | "audio" | "video" | null {
  if (!file) return null;
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "video";
  return null;
}

function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

export function UploadZone({ file, onFileSelected, disabled }: UploadZoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);

  const cat = categoryOf(file);
  const Icon = cat === "image" ? ImageIcon : cat === "audio" ? Music : cat === "video" ? Video : FileText;

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const f = e.dataTransfer.files?.[0];
    if (f) onFileSelected(f);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) onFileSelected(f);
    e.target.value = "";
  }

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        onChange={handleInputChange}
        className="sr-only"
        disabled={disabled}
      />
      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          disabled={disabled}
          className={cn(
            "group flex w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed p-5 text-center transition-all duration-150",
            "border-border bg-white/[0.015] hover:bg-white/[0.03] hover:border-accent/30",
            dragOver && "border-accent/50 bg-accent/[0.04]",
            disabled && "opacity-50 cursor-not-allowed",
          )}
          aria-label="Upload a media file"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-white/[0.02]">
            <Upload className="h-3.5 w-3.5 text-muted-foreground group-hover:text-accent transition-colors duration-150" />
          </span>
          <span className="space-y-0.5">
            <span className="block text-[12px] font-medium">Drop file or browse</span>
            <span className="block text-[10px] text-muted-foreground/70 leading-snug font-mono">
              image · audio · video
            </span>
          </span>
        </button>
      ) : (
        <div className="rounded-lg border border-border bg-white/[0.025] p-2.5 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-accent/10 text-accent shrink-0">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-medium truncate">{file.name}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5 font-mono tnum">
              {formatBytes(file.size)} · {file.type || "unknown"}
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={() => onFileSelected(null)}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-white/5 hover:text-foreground transition-colors"
              aria-label="Remove file"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
