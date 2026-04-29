"use client";

import { cn } from "@/lib/utils";
import type { DownloadArtifacts } from "./types";

interface DownloadsPanelProps {
  downloads: DownloadArtifacts | null;
}

export function DownloadsPanel({ downloads }: DownloadsPanelProps) {
  if (!downloads?.artifactUrl && !downloads?.logUrl) return null;

  return (
    <section
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 backdrop-blur-md"
    >
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Descargas
      </p>
      <div className="flex flex-col gap-3">
        {downloads.artifactUrl && (
          <a
            href={downloads.artifactUrl}
            download={downloads.artifactName}
            className="flex items-center justify-between rounded-xl border border-[var(--accent-soft)] bg-[var(--accent-soft)] px-5 py-3.5 text-[13px] font-semibold text-[var(--accent)] transition-all hover:bg-[var(--accent)] hover:text-white"
          >
            <span>{downloads.isZip ? "Descargar ZIP optimizado" : "Descargar imagen"}</span>
            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
              <path d="M8 2v10m-4-4l4 4 4-4M2 14h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        )}
        {downloads.logUrl && (
          <a
            href={downloads.logUrl}
            download={downloads.logName}
            className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-5 py-3.5 text-[13px] font-semibold text-[var(--ink-secondary)] transition-all hover:border-[var(--border-strong)] hover:bg-[var(--surface)]"
          >
            <span>Ver reporte de ejecución</span>
            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
              <path d="M13 3L3 13M3 3h10v10" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        )}
      </div>
    </section>
  );
}
