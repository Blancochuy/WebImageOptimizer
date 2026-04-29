"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { OptimizationSettings, OutputFormat } from "@/lib/types";
import { FORMAT_COPY } from "./types";

interface SettingsPanelProps {
  settings: OptimizationSettings;
  setSettings: (settings: OptimizationSettings) => void;
  isRunning: boolean;
  disabled: boolean;
}

// Quality presets — replaces raw slider for better UX
const QUALITY_PRESETS = [
  {
    id: "web",
    label: "Web",
    detail: "Archivo más ligero",
    quality: 60,
    lossless: false,
  },
  {
    id: "balanced",
    label: "Balanceado",
    detail: "Calidad y tamaño",
    quality: 76,
    lossless: false,
  },
  {
    id: "hq",
    label: "Alta calidad",
    detail: "Mínima compresión",
    quality: 90,
    lossless: false,
  },
  {
    id: "lossless",
    label: "Sin pérdida",
    detail: "Pixel perfecto",
    quality: 100,
    lossless: true,
  },
] as const;

function getActivePreset(settings: OptimizationSettings) {
  if (settings.lossless) return "lossless";
  if (settings.quality <= 65) return "web";
  if (settings.quality <= 80) return "balanced";
  return "hq";
}

export function SettingsPanel({
  settings,
  setSettings,
  isRunning,
  disabled,
}: SettingsPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const losslessAvailable = settings.outputFormat !== "jpeg";
  const controlsDisabled = isRunning || disabled || settings.autoMode;
  const activePreset = getActivePreset(settings);

  return (
    <section
      className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 backdrop-blur-md"
      style={{ animationDelay: "140ms" }}
    >
      {/* Auto mode toggle — fixed height prevents layout jump */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Modo de optimización
          </p>
          {/* Fixed-height container — text fades in place, no layout shift */}
          <div className="relative mt-1 h-10 overflow-hidden">
            <p
              className={cn(
                "absolute inset-0 text-[13px] text-[var(--ink-secondary)] transition-opacity duration-200",
                settings.autoMode ? "opacity-100" : "opacity-0 pointer-events-none"
              )}
            >
              Automático: analiza cada imagen y elige la mejor compresión.
            </p>
            <p
              className={cn(
                "absolute inset-0 text-[13px] text-[var(--ink-secondary)] transition-opacity duration-200",
                !settings.autoMode ? "opacity-100" : "opacity-0 pointer-events-none"
              )}
            >
              Manual: ajusta formato y calidad para todo el lote.
            </p>
          </div>
        </div>

        {/* Toggle switch */}
        <div className="flex shrink-0 items-center gap-2.5">
          <span className={cn(
            "text-[13px] font-semibold transition-colors duration-200",
            settings.autoMode ? "text-[var(--ink)]" : "text-[var(--ink-muted)]"
          )}>
            Inteligente
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoMode}
            disabled={isRunning || disabled}
            onClick={() => setSettings({ ...settings, autoMode: !settings.autoMode })}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
              settings.autoMode
                ? "border-[var(--accent)] bg-[var(--accent)]"
                : "border-[var(--border-strong)] bg-[var(--surface-raised)]",
              (isRunning || disabled) && "cursor-not-allowed opacity-40"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-200",
                settings.autoMode ? "left-[calc(100%-1.375rem)]" : "left-0.5"
              )}
            />
          </button>
        </div>
      </div>

      {/* Advanced options toggle */}
      <button
        type="button"
        disabled={isRunning || disabled}
        onClick={() => setShowAdvanced((v) => !v)}
        className={cn(
          "mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors",
          isRunning || disabled
            ? "cursor-not-allowed text-[var(--ink-muted)]/40"
            : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
        )}
      >
        <svg
          className={cn("h-3 w-3 transition-transform duration-200", showAdvanced && "rotate-180")}
          viewBox="0 0 12 12"
          fill="none"
        >
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {showAdvanced ? "Ocultar opciones" : "Opciones manuales"}
      </button>

      {/* Advanced panel — animated open/close */}
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          showAdvanced ? "mt-6 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div className="grid gap-6 sm:grid-cols-[1.4fr_1fr]">
            {/* Output format */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Formato de salida
              </p>
              <div className="mt-3 flex gap-2">
                {(["jpeg", "webp", "avif"] as OutputFormat[]).map((f) => {
                  const active = settings.outputFormat === f;
                  const copy = FORMAT_COPY[f];
                  return (
                    <button
                      key={f}
                      type="button"
                      disabled={controlsDisabled}
                      onClick={() => setSettings({ ...settings, outputFormat: f })}
                      className={cn(
                        "flex flex-1 flex-col items-center rounded-xl border py-2.5 transition-all",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]",
                        controlsDisabled && "cursor-not-allowed opacity-50"
                      )}
                    >
                      <span className="text-[13px] font-bold tracking-tight">{copy.label}</span>
                      <span
                        className={cn(
                          "mt-0.5 text-[9px] font-medium uppercase tracking-[0.08em]",
                          active ? "text-white/60" : "text-[var(--ink-muted)]"
                        )}
                      >
                        {copy.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quality presets */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Calidad
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {QUALITY_PRESETS.map((preset) => {
                  const isLosslessPreset = preset.id === "lossless";
                  const unavailable = isLosslessPreset && !losslessAvailable;
                  const active = activePreset === preset.id && !unavailable;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={controlsDisabled || unavailable}
                      onClick={() =>
                        setSettings({
                          ...settings,
                          quality: preset.quality,
                          lossless: preset.lossless,
                        })
                      }
                      title={unavailable ? "Sin pérdida no está disponible para JPEG" : undefined}
                      className={cn(
                        "flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]",
                        (controlsDisabled || unavailable) && "cursor-not-allowed opacity-40"
                      )}
                    >
                      <span className="text-[12px] font-semibold leading-tight">{preset.label}</span>
                      <span
                        className={cn(
                          "mt-0.5 text-[10px] leading-tight",
                          active ? "text-white/60" : "text-[var(--ink-muted)]"
                        )}
                      >
                        {preset.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!losslessAvailable && (
                <p className="mt-2 text-[10px] text-[var(--ink-muted)]">
                  Sin pérdida requiere WebP o AVIF.
                </p>
              )}
            </div>
          </div>

          <hr className="my-5 border-[var(--border)]" />

          {/* Extra switches */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex cursor-pointer items-center gap-2.5 group">
              <input
                type="checkbox"
                checked={settings.preserveExif}
                disabled={controlsDisabled}
                onChange={(e) => setSettings({ ...settings, preserveExif: e.target.checked })}
                className="checkbox-input"
              />
              <span className="text-[13px] font-medium text-[var(--ink-secondary)] group-hover:text-[var(--ink)] transition-colors">
                Conservar metadatos
              </span>
              <span
                className="flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-[var(--border)] text-[10px] font-bold text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] transition-colors"
                data-tooltip="Mantiene fecha, ubicación y ajustes de cámara"
              >
                ?
              </span>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
