"use client";

import { cn } from "@/lib/utils";
import type { OptimizationSettings, OutputFormat } from "@/lib/types";
import { FORMAT_COPY } from "./types";

interface SettingsPanelProps {
  settings: OptimizationSettings;
  setSettings: (settings: OptimizationSettings) => void;
  isRunning: boolean;
  disabled: boolean;
}

export function SettingsPanel({
  settings,
  setSettings,
  isRunning,
  disabled
}: SettingsPanelProps) {
  const losslessAvailable = settings.outputFormat !== "jpeg";

  return (
    <section
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8"
      style={{ animationDelay: "140ms" }}
    >
      <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
        {/* Output format */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Formato de salida
          </p>
          <div className="mt-3 flex gap-2">
            {(["jpeg", "webp", "avif"] as OutputFormat[]).map((f) => {
              const active = settings.outputFormat === f;
              const copy   = FORMAT_COPY[f];
              return (
                <button
                  key={f}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSettings({ ...settings, outputFormat: f })}
                  className={cn(
                    "flex flex-1 flex-col items-center rounded-xl border py-2.5 transition-all",
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-white shadow-md shadow-black/10"
                      : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]",
                  )}
                >
                  <span className="text-[13px] font-bold tracking-tight">{copy.label}</span>
                  <span className={cn(
                    "mt-0.5 text-[9px] font-medium uppercase tracking-[0.08em]",
                    active ? "text-white/60" : "text-[var(--ink-muted)]"
                  )}>
                    {copy.detail}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality slider */}
        <div className={cn(
          "transition-opacity duration-300",
          settings.lossless && losslessAvailable ? "opacity-30 pointer-events-none" : "opacity-100"
        )}>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Calidad
            </p>
            <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink)]">
              {settings.lossless && losslessAvailable ? "MAX" : settings.quality}
            </span>
          </div>
          <div className="mt-4">
            <input
              type="range"
              min="10"
              max="100"
              value={settings.quality}
              disabled={isRunning || (settings.lossless && losslessAvailable)}
              onChange={(e) => setSettings({ ...settings, quality: parseInt(e.target.value) })}
              className="range-input"
            />
            <div className="mt-2.5 flex justify-between text-[9.5px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              <span>Menor tamaño</span>
              <span>Mayor calidad</span>
            </div>
          </div>
        </div>
      </div>

      <hr className="my-6 border-[var(--border)]" />

      {/* Switches */}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-3 group">
            <input
              type="checkbox"
              checked={settings.preserveExif}
              disabled={isRunning}
              onChange={(e) => setSettings({ ...settings, preserveExif: e.target.checked })}
              className="checkbox-input"
            />
            <span className="text-[13px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink)] transition-colors">
              Conservar metadatos
            </span>
          </label>
          <div 
            className="flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-[var(--border)] text-[10px] font-bold text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] transition-colors"
            data-tooltip="Mantiene fecha, ubicación y ajustes de cámara"
          >
            ?
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className={cn(
            "flex items-center gap-3 group transition-opacity",
            !losslessAvailable ? "cursor-not-allowed opacity-40" : "cursor-pointer"
          )}>
            <input
              type="checkbox"
              checked={settings.lossless && losslessAvailable}
              disabled={isRunning || !losslessAvailable}
              onChange={(e) => setSettings({ ...settings, lossless: e.target.checked })}
              className="checkbox-input"
            />
            <span className="text-[13px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink)] transition-colors">
              Calidad idéntica
            </span>
          </label>
          <div 
            className={cn(
              "flex h-4 w-4 items-center justify-center rounded-full border text-[10px] font-bold transition-colors",
              !losslessAvailable 
                ? "border-[var(--border)] text-[var(--ink-muted)] opacity-40 cursor-not-allowed" 
                : "border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-help"
            )}
            data-tooltip={losslessAvailable ? "Comprime sin perder un solo pixel (WebP/AVIF)" : "No disponible para JPEG"}
          >
            ?
          </div>
        </div>
      </div>
    </section>
  );
}
