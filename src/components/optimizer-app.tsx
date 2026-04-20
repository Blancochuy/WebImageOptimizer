"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  IssueEntry,
  OptimizationSettings,
  OutputFormat,
  ProcessingMetrics,
  ProcessingPhase,
  WorkerOptimizeResponse,
  ZipArchiveEntry,
} from "@/lib/types";
import { optimizeImageInBrowser } from "@/lib/optimize-image";
import {
  buildLogText,
  bytesToSize,
  cn,
  createInitialMetrics,
  createObjectUrl,
  formatRatio,
  makeDownloadFilename,
  mergeIssue,
  readFileAsUint8Array,
  resolveCollision,
  sortIssues,
  summarizeWarnings,
  unzipEntries,
  withOutputExtension,
  zipEntries,
} from "@/lib/utils";

// ─── Constants ────────────────────────────────────────────────────────────────

const INITIAL_SETTINGS: OptimizationSettings = {
  outputFormat: "jpeg",
  quality: 76,
  preserveExif: true,
  lossless: false,
};

const FORMAT_COPY: Record<OutputFormat, { label: string; detail: string }> = {
  jpeg: { label: "JPEG", detail: "Universal" },
  webp: { label: "WebP", detail: "Balance" },
  avif: { label: "AVIF", detail: "Avanzado" },
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface DownloadArtifacts {
  zipName: string;
  zipUrl: string;
  logName: string;
  logUrl: string;
}

interface ValidationSummary {
  entries: ZipArchiveEntry[];
  metrics: ProcessingMetrics;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getPhaseLabel(phase: ProcessingPhase) {
  switch (phase) {
    case "idle":      return "Listo";
    case "validated": return "ZIP cargado";
    case "reading":   return "Leyendo ZIP";
    case "processing":return "Procesando";
    case "packaging": return "Empaquetando";
    case "finished":  return "Completado";
    case "cancelled": return "Cancelado";
    case "error":     return "Error";
  }
}

function computeProgress(metrics: ProcessingMetrics, phase: ProcessingPhase) {
  if (phase === "reading") {
    return metrics.bytesRead > 0 && metrics.originalBytes > 0
      ? Math.min(100, (metrics.bytesRead / metrics.originalBytes) * 100)
      : 0;
  }
  if (!metrics.totalFiles) return 0;
  if (phase === "packaging") return 96;
  if (phase === "finished")  return 100;
  return Math.min(95, (metrics.processedFiles / metrics.totalFiles) * 100);
}

function estimateConcurrency(bytesInFlight: number) {
  const base = Math.min(4, navigator.hardwareConcurrency || 2);
  if (bytesInFlight > 180 * 1024 * 1024) return 1;
  if (bytesInFlight > 96 * 1024 * 1024)  return Math.max(1, base - 2);
  if (bytesInFlight > 48 * 1024 * 1024)  return Math.max(1, base - 1);
  return base;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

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
        <path d="M7 2a5 5 0 100 10A5 5 0 007 2z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 5v4M7 10h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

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

function IssueBadge({ level }: { level: IssueEntry["level"] }) {
  const map = {
    error:   "bg-[var(--danger-soft)] text-[var(--danger)]",
    warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
    info:    "bg-[var(--info-soft)] text-[var(--ink-secondary)]",
  } as const;
  return (
    <span className={cn(
      "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em]",
      map[level]
    )}>
      {level}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function OptimizerApp() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [settings, setSettings]         = useState(INITIAL_SETTINGS);
  const [phase, setPhase]               = useState<ProcessingPhase>("idle");
  const [metrics, setMetrics]           = useState<ProcessingMetrics>(createInitialMetrics);
  const [issues, setIssues]             = useState<IssueEntry[]>([]);
  const [currentTask, setCurrentTask]   = useState("Selecciona un ZIP para empezar");
  const [downloads, setDownloads]       = useState<DownloadArtifacts | null>(null);
  const [dragActive, setDragActive]     = useState(false);
  const [validation, setValidation]     = useState<ValidationSummary | null>(null);
  const [isRunning, setIsRunning]       = useState(false);

  const downloadsRef  = useRef<DownloadArtifacts | null>(null);
  const issuesRef     = useRef<IssueEntry[]>([]);
  const metricsRef    = useRef<ProcessingMetrics>(createInitialMetrics());
  const runIdRef      = useRef(0);
  const cancelledRunRef = useRef<number | null>(null);

  const progress      = computeProgress(metrics, phase);
  const sortedIssues  = useMemo(() => sortIssues(issues).slice(0, 5), [issues]);
  const savingsLabel  =
    metrics.finalBytes > 0 && metrics.processedFiles > 0
      ? formatRatio(metrics.originalBytes, metrics.finalBytes)
      : "—";
  const losslessAvailable = settings.outputFormat !== "jpeg";
  const canOptimize = !!(validation?.metrics.supportedImages) && !isRunning && phase !== "reading";

  useEffect(() => { issuesRef.current  = issues;  }, [issues]);
  useEffect(() => { metricsRef.current = metrics; }, [metrics]);
  useEffect(() => {
    return () => {
      if (downloadsRef.current?.zipUrl) URL.revokeObjectURL(downloadsRef.current.zipUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);
    };
  }, []);

  // ─── File validation ────────────────────────────────────────────────────────

  async function validateZip(file: File) {
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setIssues([{ level: "error", message: "Solo se aceptan archivos .zip." }]);
      setValidation(null);
      setPhase("error");
      return;
    }

    setPhase("reading");
    setCurrentTask("Inspeccionando el archivo…");
    setIssues([]);
    setDownloads(null);

    if (downloadsRef.current?.zipUrl) URL.revokeObjectURL(downloadsRef.current.zipUrl);
    if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);
    downloadsRef.current = null;

    try {
      const bytes = await readFileAsUint8Array(file, (loadedBytes) => {
        setMetrics((current) => ({
          ...current,
          originalBytes: file.size,
          bytesRead: loadedBytes,
        }));
      });

      const entries = unzipEntries(bytes);
      if (!entries.length) {
        setIssues([{ level: "error", message: "El ZIP está vacío." }]);
        setValidation(null);
        setPhase("error");
        return;
      }

      const supportedImages = entries.filter((entry) => entry.supported).length;
      const nextIssues      = summarizeWarnings(file.size, entries.length);

      if (!supportedImages) {
        nextIssues.push({ level: "warning", message: "No se encontraron imágenes compatibles." });
      }

      const nextMetrics: ProcessingMetrics = {
        totalFiles:      entries.length,
        supportedImages,
        processedFiles:  0,
        originalBytes:   entries.reduce((total, entry) => total + entry.originalSize, 0),
        finalBytes:      0,
        bytesRead:       file.size,
      };

      setMetrics(nextMetrics);
      setIssues(nextIssues);
      setValidation({ entries, metrics: nextMetrics });
      setPhase("validated");
      setCurrentTask(
        supportedImages
          ? `${supportedImages} imagen${supportedImages === 1 ? "" : "s"} lista${supportedImages === 1 ? "" : "s"} para optimizar`
          : "No hay imágenes compatibles",
      );
    } catch (error) {
      setIssues([{
        level: "error",
        message: error instanceof Error
          ? `No fue posible leer el ZIP: ${error.message}`
          : "No fue posible leer el ZIP.",
      }]);
      setValidation(null);
      setPhase("error");
      setCurrentTask("Error al leer el archivo");
    }
  }

  function selectFile(file: File | null) {
    if (!file) return;
    setSelectedFile(file);
    void validateZip(file);
  }

  // ─── Cancel ────────────────────────────────────────────────────────────────

  function cancelProcessing() {
    if (!isRunning) return;
    cancelledRunRef.current = runIdRef.current;
    setIsRunning(false);
    setPhase("cancelled");
    setCurrentTask("Proceso cancelado");

    const finalIssues = mergeIssue(issuesRef.current, {
      level: "warning",
      message: "Proceso cancelado. El log parcial sigue disponible.",
    });
    setIssues(finalIssues);

    if (!selectedFile) return;
    const logBlob = new Blob(
      [buildLogText(selectedFile.name, metricsRef.current, finalIssues)],
      { type: "text/plain;charset=utf-8" },
    );
    const artifact: DownloadArtifacts = {
      zipName: "",
      zipUrl:  "",
      logName: makeDownloadFilename(selectedFile.name, "_log.txt"),
      logUrl:  createObjectUrl(logBlob),
    };
    downloadsRef.current = artifact;
    setDownloads(artifact);
  }

  // ─── Optimization ──────────────────────────────────────────────────────────

  async function runOptimization() {
    if (!selectedFile || !validation || !validation.metrics.supportedImages) return;

    runIdRef.current += 1;
    const runId = runIdRef.current;
    cancelledRunRef.current = null;

    setIsRunning(true);
    setPhase("processing");
    setCurrentTask("Preparando cola…");

    const occupiedPaths  = new Set<string>();
    const outputEntries: Array<{ path: string; data: Uint8Array }> = [];
    const pendingImages  = validation.entries.filter((entry) => entry.supported);
    const taskMap        = new Map<number, { entry: ZipArchiveEntry; plannedOutputPath: string }>();
    let collectedIssues  = [...issuesRef.current];

    const registerIssue = (issue: IssueEntry, dedupeKey?: string) => {
      collectedIssues = mergeIssue(collectedIssues, issue, dedupeKey);
      setIssues(collectedIssues);
    };

    if (settings.preserveExif) {
      registerIssue(
        { level: "warning", message: "EXIF funciona en modo best-effort y puede perderse al transcodificar." },
        "best-effort-exif",
      );
    }

    let taskId = 0, bytesInFlight = 0, completedFiles = 0, completedBytes = 0, activeTasks = 0;

    for (const entry of validation.entries) {
      if (!entry.supported) {
        outputEntries.push({ path: resolveCollision(entry.path, occupiedPaths), data: entry.data });
        completedFiles  += 1;
        completedBytes  += entry.originalSize;
      }
    }

    const updateLiveMetrics = () => {
      const nextMetrics: ProcessingMetrics = {
        totalFiles:      validation.metrics.totalFiles,
        supportedImages: validation.metrics.supportedImages,
        processedFiles:  completedFiles,
        originalBytes:   validation.metrics.originalBytes,
        finalBytes:      completedBytes,
        bytesRead:       validation.metrics.originalBytes,
      };
      setMetrics(nextMetrics);
      return nextMetrics;
    };

    updateLiveMetrics();

    const finalize = (finalIssues: IssueEntry[], finalMetrics: ProcessingMetrics) => {
      const logBlob = new Blob(
        [buildLogText(selectedFile.name, finalMetrics, finalIssues)],
        { type: "text/plain;charset=utf-8" },
      );

      let zipUrl = "", zipName = "";
      if (cancelledRunRef.current !== runId) {
        const zipBytes  = zipEntries(outputEntries);
        const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
        new Uint8Array(zipBuffer).set(zipBytes);
        zipUrl  = createObjectUrl(new Blob([zipBuffer], { type: "application/zip" }));
        zipName = makeDownloadFilename(selectedFile.name, "_optimized.zip");
      }

      if (downloadsRef.current?.zipUrl) URL.revokeObjectURL(downloadsRef.current.zipUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);

      const artifact: DownloadArtifacts = {
        zipName, zipUrl,
        logName: makeDownloadFilename(selectedFile.name, "_log.txt"),
        logUrl:  createObjectUrl(logBlob),
      };
      downloadsRef.current = artifact;
      setDownloads(artifact);
    };

    const drain = async () => {
      if (cancelledRunRef.current === runId) {
        registerIssue({ level: "warning", message: "Proceso cancelado. El ZIP de salida no se generó." });
        const finalIssues = sortIssues(collectedIssues);
        setIssues(finalIssues);
        finalize(finalIssues, updateLiveMetrics());
        setIsRunning(false);
        return;
      }

      if (completedFiles >= validation.entries.length) {
        setPhase("packaging");
        setCurrentTask("Empaquetando salida…");
        await new Promise((resolve) => setTimeout(resolve, 40));
        const finalIssues  = sortIssues(collectedIssues);
        const finalMetrics = updateLiveMetrics();
        setIssues(finalIssues);
        finalize(finalIssues, finalMetrics);
        setPhase("finished");
        setCurrentTask("Listo para descargar");
        setIsRunning(false);
        return;
      }
      schedule();
    };

    const schedule = () => {
      const slots = Math.max(0, estimateConcurrency(bytesInFlight) - activeTasks);
      if (!slots || !pendingImages.length) {
        if (!pendingImages.length && !activeTasks) void drain();
        return;
      }

      Array.from({ length: slots }).forEach(() => {
        const entry = pendingImages.shift();
        if (!entry || !entry.inputFormat) return;

        taskId  += 1;
        const requestId         = taskId;
        const plannedOutputPath = resolveCollision(
          withOutputExtension(entry.path, settings.outputFormat),
          occupiedPaths,
        );

        taskMap.set(requestId, { entry, plannedOutputPath });
        activeTasks    += 1;
        bytesInFlight  += entry.originalSize;
        setCurrentTask(`Procesando ${entry.path}`);

        const transferableBuffer = new ArrayBuffer(entry.data.byteLength);
        new Uint8Array(transferableBuffer).set(entry.data);

        void optimizeImageInBrowser({
          id:           requestId,
          buffer:       transferableBuffer,
          inputFormat:  entry.inputFormat,
          outputFormat: settings.outputFormat,
          quality:      settings.quality,
          lossless:     settings.lossless && losslessAvailable,
        }).then((response: WorkerOptimizeResponse) => {
          const current = taskMap.get(response.id);
          if (!current) return;

          taskMap.delete(response.id);
          activeTasks   -= 1;
          bytesInFlight -= current.entry.originalSize;

          const fallbackToOriginal = (reason?: string) => {
            outputEntries.push({ path: current.entry.path, data: current.entry.data });
            completedFiles  += 1;
            completedBytes  += current.entry.originalSize;
            if (reason) registerIssue({ level: "warning", message: reason, filePath: current.entry.path });
          };

          if (!response.ok) {
            fallbackToOriginal(`La imagen no pudo recodificarse y se conservó el original. ${response.error}`);
          } else {
            const optimizedBytes = new Uint8Array(response.buffer);
            if (optimizedBytes.byteLength >= current.entry.originalSize) {
              fallbackToOriginal("La versión optimizada pesaba más. Se conservó el original.");
            } else {
              outputEntries.push({ path: current.plannedOutputPath, data: optimizedBytes });
              completedFiles  += 1;
              completedBytes  += optimizedBytes.byteLength;
              if (settings.preserveExif) {
                registerIssue(
                  { level: "info", message: "Ruta transcodificada. Verifica EXIF si es crítico.", filePath: current.entry.path },
                  `exif-${current.entry.path}`,
                );
              }
            }
          }

          updateLiveMetrics();
          schedule();
        });
      });
    };

    schedule();
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <main className="relative min-h-[100dvh] overflow-hidden">
      {/* Background texture */}
      <div className="pointer-events-none fixed inset-0 fine-grid opacity-[0.6]" />

      <div className="relative mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">

        {/* Header */}
        <header className="mb-10 stagger">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                Optimizador de imágenes
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-[-0.04em] text-[var(--ink)] md:text-5xl">
                ZIP in. ZIP out.
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                Procesamiento local — tus archivos nunca salen del navegador.
              </p>
            </div>
            <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--ink-secondary)] md:flex">
              <svg className="h-3.5 w-3.5 text-[var(--accent)]" viewBox="0 0 16 16" fill="none">
                <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 2v5l3 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M8 1a7 7 0 100 14A7 7 0 008 1z" stroke="currentColor" strokeWidth="1.5" />
                <path fillRule="evenodd" clipRule="evenodd" d="M4.5 8.5l2.5 2.5 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Local&nbsp;only
            </div>
          </div>
        </header>

        {/* Two-column layout */}
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">

          {/* ── Left panel ── */}
          <div className="flex flex-col gap-5">

            {/* Drop zone */}
            <section
              className={cn(
                "rise-in rounded-2xl border-2 border-dashed transition-all duration-300",
                dragActive
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-mid)] bg-[var(--surface)]",
              )}
              style={{ animationDelay: "80ms" }}
              onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragOver={(e)  => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
              onDrop={(e)      => { e.preventDefault(); setDragActive(false); selectFile(e.dataTransfer.files.item(0)); }}
            >
              <label className="flex min-h-[200px] cursor-pointer flex-col justify-between p-6">
                <input
                  type="file"
                  accept=".zip,application/zip"
                  className="sr-only"
                  onChange={(event) => selectFile(event.target.files?.item(0) ?? null)}
                />

                {/* Top row */}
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
                  {selectedFile ? (
                    <div className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      {bytesToSize(selectedFile.size)}
                    </div>
                  ) : null}
                </div>

                {/* Main label */}
                <div>
                  <p className="text-lg font-medium tracking-[-0.02em] text-[var(--ink)]">
                    {selectedFile ? selectedFile.name : "Arrastra un ZIP o haz clic"}
                  </p>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    JPEG · PNG · WebP · AVIF
                  </p>
                </div>

                {/* Status bar */}
                <div className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm transition-all",
                  phase === "error"
                    ? "border-[var(--danger-soft)] bg-[var(--danger-soft)] text-[var(--danger)]"
                    : phase === "finished"
                      ? "border-[var(--success-soft)] bg-[var(--success-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink-secondary)]"
                )}>
                  <StatusDot phase={phase} />
                  <span className="text-[13px]">{currentTask}</span>
                </div>
              </label>
            </section>

            {/* Settings */}
            <section
              className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              style={{ animationDelay: "140ms" }}
            >
              <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">

                {/* Format selector */}
                <div>
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Formato de salida
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["jpeg", "webp", "avif"] as OutputFormat[]).map((format) => (
                      <button
                        key={format}
                        type="button"
                        onClick={() =>
                          setSettings((current) => ({
                            ...current,
                            outputFormat: format,
                            lossless: format === "jpeg" ? false : current.lossless,
                          }))
                        }
                        className={cn(
                          "group flex flex-col rounded-xl border px-3 py-3 text-left transition-all duration-200",
                          settings.outputFormat === format
                            ? "border-[var(--ink)] bg-[var(--ink)] text-white shadow-sm"
                            : "border-[var(--border)] bg-[var(--surface-raised)] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-white",
                        )}
                      >
                        <span className="text-sm font-semibold leading-none">
                          {FORMAT_COPY[format].label}
                        </span>
                        <span className={cn(
                          "mt-1.5 text-[10px] font-medium uppercase tracking-[0.1em]",
                          settings.outputFormat === format
                            ? "text-white/60"
                            : "text-[var(--ink-muted)]"
                        )}>
                          {FORMAT_COPY[format].detail}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quality + checkboxes */}
                <div className="flex flex-col gap-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                        Calidad
                      </p>
                      <span className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-0.5 font-mono text-xs text-[var(--ink)]">
                        {settings.quality}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={95}
                      step={1}
                      value={settings.quality}
                      onChange={(e) =>
                        setSettings((current) => ({ ...current, quality: Number(e.target.value) }))
                      }
                      className="w-full"
                    />
                    <div className="mt-1.5 flex justify-between text-[10px] text-[var(--ink-muted)]">
                      <span>Menor tamaño</span>
                      <span>Mayor calidad</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-[var(--ink)]">
                      <span>Preservar EXIF</span>
                      <input
                        type="checkbox"
                        checked={settings.preserveExif}
                        onChange={(e) =>
                          setSettings((current) => ({ ...current, preserveExif: e.target.checked }))
                        }
                      />
                    </label>
                    <label className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 text-sm",
                      losslessAvailable ? "text-[var(--ink)]" : "cursor-not-allowed text-[var(--ink-muted)] opacity-50"
                    )}>
                      <span>Modo sin pérdida</span>
                      <input
                        type="checkbox"
                        checked={settings.lossless}
                        disabled={!losslessAvailable}
                        onChange={(e) =>
                          setSettings((current) => ({ ...current, lossless: e.target.checked }))
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right panel ── */}
          <aside className="flex flex-col gap-5">

            {/* Progress card */}
            <section
              className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              style={{ animationDelay: "100ms" }}
            >
              {/* Progress header */}
              <div className="mb-4 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    {getPhaseLabel(phase)}
                  </p>
                  <p className="mt-1 text-4xl font-semibold tracking-[-0.05em] text-[var(--ink)]">
                    {progress.toFixed(0)}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm tabular-nums text-[var(--ink-secondary)]">
                    {metrics.processedFiles}/{metrics.totalFiles || 0}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">archivos</p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--ink)] transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {/* Stats row */}
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat label="Original"    value={bytesToSize(metrics.originalBytes)} />
                <Stat label="Final"       value={bytesToSize(metrics.finalBytes)} />
                <Stat label="Ahorro"      value={savingsLabel} highlight={metrics.finalBytes > 0} />
              </div>

              {/* Compatible images count */}
              {validation?.metrics.supportedImages ? (
                <p className="mt-3 text-[11px] text-[var(--ink-muted)]">
                  {validation.metrics.supportedImages} imagen{validation.metrics.supportedImages === 1 ? "" : "es"} compatible{validation.metrics.supportedImages === 1 ? "" : "s"} detectada{validation.metrics.supportedImages === 1 ? "" : "s"}.
                </p>
              ) : null}

              {/* Actions */}
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => void runOptimization()}
                  disabled={!canOptimize}
                  className={cn(
                    "flex h-10 flex-1 items-center justify-center rounded-xl text-[13px] font-semibold transition-all duration-200",
                    canOptimize
                      ? "bg-[var(--ink)] text-white hover:-translate-y-[1px] hover:bg-[rgba(26,24,22,0.88)] active:scale-[0.98]"
                      : "cursor-not-allowed bg-[var(--surface-muted)] text-[var(--ink-muted)]"
                  )}
                >
                  {isRunning ? (
                    <span className="flex items-center gap-2">
                      <svg className="spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeDasharray="31.4" strokeDashoffset="10" strokeLinecap="round" />
                      </svg>
                      Procesando
                    </span>
                  ) : "Optimizar"}
                </button>
                <button
                  type="button"
                  onClick={cancelProcessing}
                  disabled={!isRunning}
                  className={cn(
                    "flex h-10 items-center gap-1.5 rounded-xl border px-4 text-[13px] font-medium transition-all duration-200",
                    isRunning
                      ? "border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--surface-muted)] active:scale-[0.98]"
                      : "cursor-not-allowed border-[var(--border)] text-[var(--ink-muted)] opacity-50"
                  )}
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 14 14" fill="currentColor">
                    <rect x="2" y="2" width="10" height="10" rx="2" />
                  </svg>
                  Cancelar
                </button>
              </div>
            </section>

            {/* Downloads */}
            {(downloads?.zipUrl || downloads?.logUrl) && (
              <section
                className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Descargas
                </p>
                <div className="flex flex-col gap-2">
                  {downloads.zipUrl ? (
                    <a
                      href={downloads.zipUrl}
                      download={downloads.zipName}
                      className="flex h-11 items-center justify-between rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 text-sm font-medium text-[var(--accent)] transition-all duration-200 hover:bg-[rgba(28,114,96,0.15)] active:scale-[0.99]"
                    >
                      <span>Descargar ZIP optimizado</span>
                      <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
                        <path d="M8 2v8M5 7l3 3 3-3M2 13h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </a>
                  ) : null}
                  {downloads.logUrl ? (
                    <a
                      href={downloads.logUrl}
                      download={downloads.logName}
                      className="flex h-11 items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 text-sm font-medium text-[var(--ink-secondary)] transition-all duration-200 hover:bg-[var(--surface)] hover:border-[var(--border-mid)] active:scale-[0.99]"
                    >
                      <span>Descargar log</span>
                      <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none">
                        <path d="M8 2v8M5 7l3 3 3-3M2 13h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </a>
                  ) : null}
                </div>
              </section>
            )}

            {/* Issues */}
            <section
              className="rise-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              style={{ animationDelay: "160ms" }}
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Incidencias
                </p>
                {sortedIssues.length > 0 && (
                  <span className="rounded-full border border-[var(--border)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                    {sortedIssues.length}
                  </span>
                )}
              </div>

              {sortedIssues.length ? (
                <div className="flex flex-col gap-2 stagger">
                  {sortedIssues.map((issue, index) => (
                    <div
                      key={`${issue.filePath ?? "global"}-${issue.message}-${index}`}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <IssueBadge level={issue.level} />
                        {issue.filePath ? (
                          <span className="max-w-[140px] truncate text-[10px] text-[var(--ink-muted)]" title={issue.filePath}>
                            {issue.filePath}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-[13px] leading-5 text-[var(--ink-secondary)]">
                        {issue.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3.5">
                  <svg className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
                    <path d="M5.5 8.5l2 2 3-4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-[13px] text-[var(--ink-muted)]">Sin incidencias</span>
                </div>
              )}
            </section>

          </aside>
        </div>

        {/* Footer */}
        <footer className="mt-10 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
          <span>Procesamiento en el navegador · Sin servidor</span>
          <span>JPEG · PNG · WebP · AVIF</span>
        </footer>
      </div>
    </main>
  );
}
