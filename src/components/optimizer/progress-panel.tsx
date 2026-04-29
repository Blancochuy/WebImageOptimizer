"use client";

import { bytesToSize, cn, formatRatio } from "@/lib/utils";
import type { ProcessingMetrics, ProcessingPhase } from "@/lib/types";

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn(
      "rounded-xl border px-4 py-3",
      highlight
        ? "border-[var(--accent-soft)] bg-[var(--accent-soft)]"
        : "border-[var(--border)] bg-[var(--surface)]"
    )}>
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </p>
      <p className={cn(
        "mt-1.5 text-lg font-medium tracking-tight",
        highlight ? "text-[var(--accent)]" : "text-[var(--ink)]"
      )}>
        {value}
      </p>
    </div>
  );
}

interface ProgressPanelProps {
  metrics: ProcessingMetrics;
  phase: ProcessingPhase;
  progress: number;
  isRunning: boolean;
  canOptimize: boolean;
  onOptimize: () => void;
  onCancel: () => void;
}

export function ProgressPanel({
  metrics,
  phase,
  progress,
  isRunning,
  canOptimize,
  onOptimize,
  onCancel
}: ProgressPanelProps) {
  const savingsLabel =
    metrics.finalBytes > 0 && metrics.processedFiles > 0
      ? formatRatio(metrics.originalBytes, metrics.finalBytes)
      : "0%";

  return (
    <section
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 backdrop-blur-md"
      style={{ animationDelay: "100ms" }}
    >
      {/* Progress header */}
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Progreso
          </p>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-4xl font-bold tracking-tight text-[var(--ink)]">
              {Math.round(progress)}%
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">
            {metrics.processedFiles} / {metrics.totalFiles || metrics.supportedImages || 0}
          </p>
          <p className="text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
            archivos
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-8 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Original" value={bytesToSize(metrics.originalBytes)} />
        <Stat label="Final" value={metrics.finalBytes > 0 ? bytesToSize(metrics.finalBytes) : "..."} />
        <Stat label="Ahorro" value={savingsLabel} highlight={metrics.finalBytes > 0} />
      </div>

      {/* Actions */}
      <div className="mt-8 flex gap-3">
        <button
          type="button"
          disabled={!canOptimize}
          onClick={onOptimize}
          className={cn(
            "flex h-11 flex-1 items-center justify-center rounded-xl font-semibold transition-all",
            canOptimize
              ? "bg-[var(--accent)] text-white shadow-lg shadow-indigo-500/20 hover:translate-y-[-1px] hover:shadow-indigo-500/30 active:scale-[0.98]"
              : "cursor-not-allowed bg-[var(--surface-muted)] text-[var(--ink-muted)]"
          )}
        >
          {isRunning ? "Procesando..." : "Optimizar imágenes"}
        </button>

        <button
          type="button"
          disabled={!isRunning}
          onClick={onCancel}
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl border transition-all",
            isRunning
              ? "border-[var(--danger-soft)] bg-[var(--danger-soft)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white"
              : "cursor-not-allowed border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-muted)]"
          )}
          title="Cancelar proceso"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
            <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </section>
  );
}
