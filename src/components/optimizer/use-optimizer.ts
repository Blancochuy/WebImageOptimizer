"use client";

import { useEffect, useRef, useState } from "react";
import type {
  IssueEntry,
  OptimizationSettings,
  ProcessingMetrics,
  ProcessingPhase,
  WorkerOptimizeResponse,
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

export function useOptimizer() {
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

  useEffect(() => { issuesRef.current  = issues;  }, [issues]);
  useEffect(() => { metricsRef.current = metrics; }, [metrics]);
  useEffect(() => {
    return () => {
      if (downloadsRef.current?.zipUrl) URL.revokeObjectURL(downloadsRef.current.zipUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);
    };
  }, []);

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

  function cancelProcessing() {
    if (!isRunning) return;
    cancelledRunRef.current = runIdRef.current;
    setIsRunning(false);
    setPhase("cancelled");
    setCurrentTask("Proceso cancelado");

    const finalIssues = mergeIssue(issuesRef.current, {
      level: "warning",
      message: "Operación cancelada por el usuario.",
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

    const pendingImages   = [...validation.entries].filter((e) => e.supported);
    const outputEntries: { path: string; data: Uint8Array }[] = [];
    const collectedIssues = [...issues];

    let completedFiles = 0;
    let completedBytes = 0;
    let activeTasks    = 0;
    let bytesInFlight  = 0;
    let taskId         = 0;

    const taskMap = new Map<number, { entry: any; plannedOutputPath: string }>();
    const occupiedPaths = new Set(validation.entries.map((e) => e.path));

    const registerIssue = (issue: IssueEntry, dedupKey?: string) => {
      const merged = mergeIssue(collectedIssues, issue, dedupKey);
      if (merged.length !== collectedIssues.length) {
        collectedIssues.length = 0;
        collectedIssues.push(...merged);
      }
    };

    const updateLiveMetrics = () => {
      const live: ProcessingMetrics = {
        ...metricsRef.current,
        processedFiles: completedFiles,
        finalBytes:     completedBytes,
      };
      setMetrics(live);
      return live;
    };

    const finalize = (finalIssues: IssueEntry[], finalMetrics: ProcessingMetrics) => {
      const logBlob = new Blob(
        [buildLogText(selectedFile!.name, finalMetrics, finalIssues)],
        { type: "text/plain;charset=utf-8" },
      );

      let zipUrl = "", zipName = "";
      if (cancelledRunRef.current !== runId) {
        const zipBytes  = zipEntries(outputEntries);
        const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
        new Uint8Array(zipBuffer).set(zipBytes);
        zipUrl  = createObjectUrl(new Blob([zipBuffer], { type: "application/zip" }));
        zipName = makeDownloadFilename(selectedFile!.name, "_optimized.zip");
      }

      if (downloadsRef.current?.zipUrl) URL.revokeObjectURL(downloadsRef.current.zipUrl);
      if (downloadsRef.current?.logUrl) URL.revokeObjectURL(downloadsRef.current.logUrl);

      const artifact: DownloadArtifacts = {
        zipName, zipUrl,
        logName: makeDownloadFilename(selectedFile!.name, "_log.txt"),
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
      if (cancelledRunRef.current === runId) return;

      const estimateConcurrency = (bytes: number) => {
        const base = Math.min(4, navigator.hardwareConcurrency || 2);
        if (bytes > 180 * 1024 * 1024) return 1;
        if (bytes > 96 * 1024 * 1024)  return Math.max(1, base - 2);
        if (bytes > 48 * 1024 * 1024)  return Math.max(1, base - 1);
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
          lossless:     settings.lossless && (settings.outputFormat !== "jpeg"),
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

  return {
    selectedFile,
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
    selectFile,
    cancelProcessing,
    runOptimization,
  };
}
