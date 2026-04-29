"use client";

import { bytesToSize, cn } from "@/lib/utils";
import type { ProcessingPhase } from "@/lib/types";

function StatusDot({ phase }: { phase: ProcessingPhase }) {
  if (phase === "processing" || phase === "reading" || phase === "packaging") {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-soft)]">
        <svg className="spin h-3 w-3 text-[var(--accent)]" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeDasharray="31.4" strokeDashoffset="10" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (phase === "finished") {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--success-soft)]">
        <svg className="h-3 w-3 text-[var(--accent)]" viewBox="0 0 14 14" fill="none">
          <path d="M2.5 7l3 3 6-6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (phase === "error") {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--danger-soft)]">
        <svg className="h-3 w-3 text-[var(--danger)]" viewBox="0 0 14 14" fill="none">
          <path d="M7 4v4M7 10h.01" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface-muted)]">
      <svg className="h-3 w-3 text-[var(--ink-secondary)]" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 5v2M7 9h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

interface DropZoneProps {
  inputFiles: File[];
  dragActive: boolean;
  setDragActive: (active: boolean) => void;
  onFilesSelect: (files: FileList | null) => void;
  phase: ProcessingPhase;
  currentTask: string;
}

export function DropZone({
  inputFiles,
  dragActive,
  setDragActive,
  onFilesSelect,
  phase,
  currentTask
}: DropZoneProps) {
  const totalSize = inputFiles.reduce((acc, f) => acc + f.size, 0);
  const displayName = inputFiles.length > 1 
    ? `${inputFiles.length} archivos seleccionados` 
    : inputFiles.length === 1 ? inputFiles[0].name : "Arrastra un ZIP o imágenes";

  return (
    <section
      className={cn(
        "rise-in rounded-2xl border-2 border-dashed transition-all duration-300",
        dragActive
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border-mid)] bg-[var(--surface)] backdrop-blur-md",
      )}
      style={{ animationDelay: "80ms" }}
      onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
      onDragOver={(e)  => { e.preventDefault(); setDragActive(true); }}
      onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
      onDrop={(e)      => { e.preventDefault(); setDragActive(false); onFilesSelect(e.dataTransfer.files); }}
    >
      <label className="flex min-h-[260px] cursor-pointer flex-col justify-between p-10">
        <input
          type="file"
          accept=".zip,image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="sr-only"
          onChange={(event) => onFilesSelect(event.target.files)}
        />

        <div className="flex items-start justify-between gap-4">
          <div className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl border transition-all",
            dragActive
              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
              : "border-[var(--border)] bg-[var(--surface-raised)]"
          )}>
            <svg className={cn("h-5 w-5", dragActive ? "text-[var(--accent)]" : "text-[var(--ink-secondary)]")} viewBox="0 0 24 24" fill="none">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {inputFiles.length > 0 ? (
            <div className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              {bytesToSize(totalSize)}
            </div>
          ) : null}
        </div>

        <div>
          <p className="truncate text-lg font-medium tracking-[-0.02em] text-[var(--ink)]" title={inputFiles.length === 1 ? inputFiles[0].name : undefined}>
            {displayName}
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            JPEG · PNG · WebP · AVIF
          </p>
        </div>

        <div className={cn(
          "flex h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm transition-all",
          phase === "error"
            ? "border-[var(--danger-soft)] bg-[var(--danger-soft)] text-[var(--danger)]"
            : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-secondary)]"
        )}>
          <StatusDot phase={phase} />
          <span className="truncate">{currentTask}</span>
        </div>
      </label>
    </section>
  );
}
