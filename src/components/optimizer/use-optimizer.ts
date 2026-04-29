"use client";

import { useEffect, useRef, useState } from "react";
import type {
  IssueEntry,
  SupportedInputFormat,
  OutputFormat,
  ProcessingMetrics,
  ProcessingPhase,
  WorkerOptimizeResponse,
  ZipArchiveEntry,
} from "@/lib/types";
import { optimizeImageInBrowser } from "@/lib/optimize-image";
import {
  buildLogText,
  createInitialMetrics,
  createObjectUrl,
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
import { INITIAL_SETTINGS, type DownloadArtifacts, type ValidationSummary } from "./types";

const AUTO_SKIP_BELOW_BYTES = 12 * 1024;
const AUTO_MIN_SAVINGS_RATIO = 0.02;

type EncodePlan = {
  outputFormat: OutputFormat;
  quality: number;
  lossless: boolean;
  label: string;
};

export function useOptimizer() {
  const [inputFiles, setInputFiles] = useState<File[]>([]);
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [phase, setPhase] = useState<ProcessingPhase>("idle");
  const [metrics, setMetrics] = useState<ProcessingMetrics>(createInitialMetrics);
  const [issues, setIssues] = useState<IssueEntry[]>([]);
  const [currentTask, setCurrentTask] = useState("Selecciona archivos para empezar");
  const [downloads, setDownloads] = useState<DownloadArtifacts | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [validation, setValidation] = useState<ValidationSummary | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const downloadsRef = useRef<DownloadArtifacts | null>(null);
  const issuesRef = useRef<IssueEntry[]>([]);
  const metricsRef = useRef<ProcessingMetrics>(createInitialMetrics());
  const runIdRef = useRef(0);
  const cancelledRunRef = useRef<number | null>(null);

  useEffect(() => {
    issuesRef.current = issues;
  }, [issues]);

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  useEffect(() => {
    return () => {
      if (downloadsRef.current?.artifactUrl) URL.revokeObjectURL(downloadsRef.current.artifactUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);
    };
  }, []);

  async function validateInputFiles(files: File[]) {
    if (!files.length) return;

    setPhase("reading");
    setCurrentTask("Inspeccionando archivos...");
    setIssues([]);
    setDownloads(null);

    if (downloadsRef.current?.artifactUrl) URL.revokeObjectURL(downloadsRef.current.artifactUrl);
    if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);
    downloadsRef.current = null;

    try {
      const isSingleZip = files.length === 1 && files[0].name.toLowerCase().endsWith(".zip");
      let entries: ZipArchiveEntry[] = [];
      let totalOriginalBytes = 0;

      if (isSingleZip) {
        const file = files[0];
        const bytes = await readFileAsUint8Array(file, (loadedBytes) => {
          setMetrics((current) => ({
            ...current,
            originalBytes: file.size,
            bytesRead: loadedBytes,
          }));
        });
        entries = unzipEntries(bytes);
        totalOriginalBytes = file.size;
        if (!entries.length) {
          throw new Error("El ZIP está vacío.");
        }
      } else {
        for (const file of files) {
          if (file.name.toLowerCase().endsWith(".zip")) {
            setIssues((prev) => [...prev, { level: "warning", message: `El archivo ${file.name} es un ZIP. Por favor sube un solo ZIP o múltiples imágenes sueltas, no mezclado.` }]);
            continue;
          }
          
          const bytes = await readFileAsUint8Array(file);
          
          let inputFormat: SupportedInputFormat | undefined;
          const mime = file.type.toLowerCase();
          if (mime === "image/jpeg" || file.name.match(/\.(jpg|jpeg)$/i)) inputFormat = "jpeg";
          else if (mime === "image/png" || file.name.match(/\.png$/i)) inputFormat = "png";
          else if (mime === "image/webp" || file.name.match(/\.webp$/i)) inputFormat = "webp";
          else if (mime === "image/avif" || file.name.match(/\.avif$/i)) inputFormat = "avif";

          entries.push({
            path: file.name,
            data: bytes,
            inputFormat,
            originalSize: bytes.byteLength,
            supported: !!inputFormat
          });
          totalOriginalBytes += bytes.byteLength;
        }
        
        if (!entries.length) {
           throw new Error("No se encontraron imágenes válidas.");
        }
      }

      const supportedImages = entries.filter((entry) => entry.supported).length;
      const nextIssues = summarizeWarnings(totalOriginalBytes, entries.length);

      if (!supportedImages) {
        nextIssues.push({ level: "warning", message: "No se encontraron imágenes compatibles." });
      }

      const nextMetrics: ProcessingMetrics = {
        totalFiles: entries.length,
        supportedImages,
        processedFiles: 0,
        originalBytes: entries.reduce((total, entry) => total + entry.originalSize, 0),
        finalBytes: 0,
        bytesRead: totalOriginalBytes,
      };

      setMetrics(nextMetrics);
      setIssues(nextIssues);
      setValidation({ entries, metrics: nextMetrics });
      setPhase("validated");
      setCurrentTask(
        supportedImages
          ? `${supportedImages} imagen${supportedImages === 1 ? "" : "es"} lista${supportedImages === 1 ? "" : "s"} para optimizar`
          : "No hay imágenes compatibles",
      );
    } catch (error) {
      setIssues([
        {
          level: "error",
          message:
            error instanceof Error
              ? `Error al leer: ${error.message}`
              : "No fue posible procesar los archivos.",
        },
      ]);
      setValidation(null);
      setPhase("error");
      setCurrentTask("Error al leer archivos");
    }
  }

  function selectFiles(files: FileList | File[] | null) {
    if (!files || files.length === 0) return;
    const filesArray = Array.from(files);
    setInputFiles(filesArray);
    void validateInputFiles(filesArray);
  }

  function cancelProcessing() {
    if (!isRunning) return;
    cancelledRunRef.current = runIdRef.current;
    setIsRunning(false);
    setPhase("cancelled");
    setCurrentTask("Proceso cancelado");

    const finalIssues = mergeIssue(issuesRef.current, {
      level: "warning",
      message: "Operacion cancelada por el usuario.",
    });
    setIssues(finalIssues);
  }

  async function runOptimization() {
    if (!validation || isRunning) return;

    setIsRunning(true);
    setPhase("processing");
    runIdRef.current += 1;
    const runId = runIdRef.current;
    cancelledRunRef.current = null;

    const pendingImages = [...validation.entries].filter((e) => e.supported);
    const outputEntries: { path: string; data: Uint8Array }[] = [];
    const collectedIssues = [...issues];

    let completedFiles = 0;
    let completedBytes = 0;
    let activeTasks = 0;
    let bytesInFlight = 0;
    let taskId = 0;

    const taskMap = new Map<number, { entry: ZipArchiveEntry }>();
    const occupiedPaths = new Set(validation.entries.map((e) => e.path));

    const registerIssue = (issue: IssueEntry, dedupKey?: string) => {
      const merged = mergeIssue(collectedIssues, issue, dedupKey);
      if (merged.length !== collectedIssues.length) {
        collectedIssues.length = 0;
        collectedIssues.push(...merged);
      }
    };

    const shouldSkipLosslessAttempt = (entry: Pick<ZipArchiveEntry, "inputFormat">) => {
      if (!settings.lossless) return false;
      if (!entry.inputFormat) return false;
      if (settings.outputFormat !== entry.inputFormat) return false;
      return entry.inputFormat === "webp" || entry.inputFormat === "avif";
    };

    const makeBufferCopy = (bytes: Uint8Array) => {
      const copy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(copy).set(bytes);
      return copy;
    };

    const buildAutoPlans = (entry: ZipArchiveEntry): EncodePlan[] => {
      const format = entry.inputFormat;
      if (!format) return [];

      const plansByFormat: Record<typeof format, EncodePlan[]> = {
        jpeg: [
          { outputFormat: "avif", quality: 50, lossless: false, label: "AUTO_AVIF_Q50" },
          { outputFormat: "webp", quality: 72, lossless: false, label: "AUTO_WEBP_Q72" },
          { outputFormat: "jpeg", quality: 76, lossless: false, label: "AUTO_JPEG_Q76" },
        ],
        png: [
          { outputFormat: "avif", quality: 48, lossless: false, label: "AUTO_AVIF_Q48" },
          { outputFormat: "webp", quality: 74, lossless: false, label: "AUTO_WEBP_Q74" },
          { outputFormat: "webp", quality: 100, lossless: true, label: "AUTO_WEBP_LOSSLESS" },
        ],
        webp: [
          { outputFormat: "webp", quality: 70, lossless: false, label: "AUTO_WEBP_Q70" },
          { outputFormat: "avif", quality: 46, lossless: false, label: "AUTO_AVIF_Q46" },
        ],
        avif: [
          { outputFormat: "avif", quality: 44, lossless: false, label: "AUTO_AVIF_Q44" },
          { outputFormat: "webp", quality: 70, lossless: false, label: "AUTO_WEBP_Q70" },
        ],
      };

      const deduped = new Map<string, EncodePlan>();
      for (const plan of plansByFormat[format]) {
        const key = `${plan.outputFormat}-${plan.quality}-${plan.lossless ? "1" : "0"}`;
        if (!deduped.has(key)) deduped.set(key, plan);
      }
      return [...deduped.values()];
    };

    const optimizeWithAutoPlans = async (entry: ZipArchiveEntry, requestId: number) => {
      if (!entry.inputFormat) return { accepted: false, reason: "Formato no compatible." } as const;
      if (entry.originalSize <= AUTO_SKIP_BELOW_BYTES) {
        return {
          accepted: false,
          reason: "Archivo pequeno; se conserva para priorizar velocidad.",
        } as const;
      }

      const plans = buildAutoPlans(entry);
      let best: { bytes: Uint8Array; outputFormat: OutputFormat; label: string } | null = null;

      for (const plan of plans) {
        const response = await optimizeImageInBrowser({
          id: requestId,
          buffer: makeBufferCopy(entry.data),
          inputFormat: entry.inputFormat,
          outputFormat: plan.outputFormat,
          quality: plan.quality,
          lossless: plan.lossless,
        });

        if (!response.ok) continue;

        const encoded = new Uint8Array(response.buffer);
        if (!best || encoded.byteLength < best.bytes.byteLength) {
          best = { bytes: encoded, outputFormat: plan.outputFormat, label: plan.label };
        }
      }

      if (!best) {
        return {
          accepted: false,
          reason: "No fue posible recodificar con los planes automaticos.",
        } as const;
      }

      const targetMaxSize = Math.floor(entry.originalSize * (1 - AUTO_MIN_SAVINGS_RATIO));
      if (best.bytes.byteLength > targetMaxSize) {
        return {
          accepted: false,
          reason: "Ganancia insuficiente en modo automatico; se conserva original.",
        } as const;
      }

      return {
        accepted: true,
        bytes: best.bytes,
        outputFormat: best.outputFormat,
        label: best.label,
      } as const;
    };

    const updateLiveMetrics = () => {
      const live: ProcessingMetrics = {
        ...metricsRef.current,
        processedFiles: completedFiles,
        finalBytes: completedBytes,
      };
      setMetrics(live);
      return live;
    };

    const finalize = (finalIssues: IssueEntry[], finalMetrics: ProcessingMetrics) => {
      const baseName = inputFiles.length === 1 ? inputFiles[0].name : "lote_imagenes";
      
      const logBlob = new Blob([buildLogText(baseName, finalMetrics, finalIssues)], {
        type: "text/plain;charset=utf-8",
      });

      let artifactUrl = "";
      let artifactName = "";
      let isZip = true;
      
      if (cancelledRunRef.current !== runId) {
        if (outputEntries.length === 1 && (inputFiles.length === 1 && !inputFiles[0].name.toLowerCase().endsWith('.zip'))) {
          const entry = outputEntries[0];
          const blob = new Blob([entry.data.buffer as ArrayBuffer]);
          artifactUrl = createObjectUrl(blob);
          artifactName = entry.path;
          isZip = false;
        } else {
          const zipBytes = zipEntries(outputEntries);
          const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
          new Uint8Array(zipBuffer).set(zipBytes);
          artifactUrl = createObjectUrl(new Blob([zipBuffer], { type: "application/zip" }));
          artifactName = makeDownloadFilename(baseName, "_optimized.zip");
          isZip = true;
        }
      }

      if (downloadsRef.current?.artifactUrl) URL.revokeObjectURL(downloadsRef.current.artifactUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);

      const artifact: DownloadArtifacts = {
        artifactName,
        artifactUrl,
        isZip,
        logName: makeDownloadFilename(baseName, "_log.txt"),
        logUrl: createObjectUrl(logBlob),
      };
      downloadsRef.current = artifact;
      setDownloads(artifact);
    };

    const drain = async () => {
      if (cancelledRunRef.current === runId) {
        registerIssue({ level: "warning", message: "Proceso cancelado. El ZIP de salida no se genero." });
        const finalIssues = sortIssues(collectedIssues);
        setIssues(finalIssues);
        finalize(finalIssues, updateLiveMetrics());
        setIsRunning(false);
        return;
      }

      if (completedFiles >= validation.entries.length) {
        setPhase("packaging");
        setCurrentTask("Empaquetando salida...");
        await new Promise((resolve) => setTimeout(resolve, 40));
        const finalIssues = sortIssues(collectedIssues);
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
      if (cancelledRunRef.current === runId) return;

      const estimateConcurrency = (bytes: number) => {
        const base = Math.min(4, navigator.hardwareConcurrency || 2);
        if (bytes > 180 * 1024 * 1024) return 1;
        if (bytes > 96 * 1024 * 1024) return Math.max(1, base - 2);
        if (bytes > 48 * 1024 * 1024) return Math.max(1, base - 1);
        return base;
      };

      const slots = Math.max(0, estimateConcurrency(bytesInFlight) - activeTasks);
      if (!slots || !pendingImages.length) {
        if (!pendingImages.length && !activeTasks) void drain();
        return;
      }

      Array.from({ length: slots }).forEach(() => {
        const entry = pendingImages.shift();
        if (!entry || !entry.inputFormat) return;

        if (shouldSkipLosslessAttempt(entry)) {
          outputEntries.push({ path: entry.path, data: entry.data });
          completedFiles += 1;
          completedBytes += entry.originalSize;
          registerIssue(
            {
              level: "info",
              message: `Se omitio recompresion lossless (${entry.inputFormat.toUpperCase()}->${settings.outputFormat.toUpperCase()}) por baja probabilidad de mejora.`,
              filePath: entry.path,
            },
            `skip-lossless-${entry.path}`,
          );
          updateLiveMetrics();
          if (!pendingImages.length && !activeTasks) void drain();
          return;
        }

        taskId += 1;
        const requestId = taskId;
        taskMap.set(requestId, { entry });
        activeTasks += 1;
        bytesInFlight += entry.originalSize;
        setCurrentTask(`Procesando ${entry.path}`);

        const optimizationPromise: Promise<
          | { ok: true; buffer: ArrayBuffer; outputFormat: OutputFormat; label?: string }
          | { ok: false; error: string }
        > = settings.autoMode
          ? optimizeWithAutoPlans(entry, requestId).then((result) => {
              if (!result.accepted) {
                return { ok: false, error: result.reason || "No hubo mejora en modo automatico." };
              }
              return {
                ok: true,
                buffer: makeBufferCopy(result.bytes),
                outputFormat: result.outputFormat,
                label: result.label,
              };
            })
          : optimizeImageInBrowser({
              id: requestId,
              buffer: makeBufferCopy(entry.data),
              inputFormat: entry.inputFormat,
              outputFormat: settings.outputFormat,
              quality: settings.quality,
              lossless: settings.lossless && settings.outputFormat !== "jpeg",
            }).then((response: WorkerOptimizeResponse) => {
              if (!response.ok) return { ok: false, error: response.error };
              return { ok: true, buffer: response.buffer, outputFormat: settings.outputFormat };
            });

        void optimizationPromise.then((response) => {
          const current = taskMap.get(requestId);
          if (!current) return;

          taskMap.delete(requestId);
          activeTasks -= 1;
          bytesInFlight -= current.entry.originalSize;

          const fallbackToOriginal = (reason?: string) => {
            outputEntries.push({ path: current.entry.path, data: current.entry.data });
            completedFiles += 1;
            completedBytes += current.entry.originalSize;
            if (reason) registerIssue({ level: "warning", message: reason, filePath: current.entry.path });
          };

          if (!response.ok) {
            fallbackToOriginal(
              settings.autoMode
                ? response.error
                : `La imagen no pudo recodificarse y se conservo el original. ${response.error}`,
            );
          } else {
            const optimizedBytes = new Uint8Array(response.buffer);
            if (optimizedBytes.byteLength >= current.entry.originalSize) {
              fallbackToOriginal("La version optimizada pesaba mas. Se conservo el original.");
            } else {
              const plannedOutputPath = resolveCollision(
                withOutputExtension(current.entry.path, response.outputFormat),
                occupiedPaths,
              );
              outputEntries.push({ path: plannedOutputPath, data: optimizedBytes });
              completedFiles += 1;
              completedBytes += optimizedBytes.byteLength;
              if (settings.autoMode && response.label) {
                registerIssue(
                  {
                    level: "info",
                    message: `Plan inteligente aplicado: ${response.label}.`,
                    filePath: current.entry.path,
                  },
                  `auto-plan-${current.entry.path}`,
                );
              }
              if (settings.preserveExif) {
                registerIssue(
                  {
                    level: "info",
                    message: "Ruta transcodificada. Verifica EXIF si es critico.",
                    filePath: current.entry.path,
                  },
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

  return {
    inputFiles,
    settings,
    setSettings,
    phase,
    metrics,
    issues,
    currentTask,
    downloads,
    dragActive,
    setDragActive,
    validation,
    isRunning,
    selectFiles,
    cancelProcessing,
    runOptimization,
  };
}
