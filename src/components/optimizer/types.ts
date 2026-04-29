import type {
  IssueEntry,
  OptimizationSettings,
  OutputFormat,
  ProcessingMetrics,
  ProcessingPhase,
  ZipArchiveEntry,
} from "@/lib/types";

export interface DownloadArtifacts {
  artifactName: string;
  artifactUrl: string;
  isZip: boolean;
  logName: string;
  logUrl: string;
}

export interface ValidationSummary {
  entries: ZipArchiveEntry[];
  metrics: ProcessingMetrics;
}

export const INITIAL_SETTINGS: OptimizationSettings = {
  autoMode: true,
  outputFormat: "jpeg",
  quality: 76,
  preserveExif: true,
  lossless: false,
};

export const FORMAT_COPY: Record<OutputFormat, { label: string; detail: string }> = {
  jpeg: { label: "JPEG", detail: "Universal" },
  webp: { label: "WebP", detail: "Balance" },
  avif: { label: "AVIF", detail: "Avanzado" },
};

export function getPhaseLabel(phase: ProcessingPhase) {
  switch (phase) {
    case "idle":      return "Listo";
    case "validated": return "Archivos cargados";
    case "reading":   return "Leyendo archivos";
    case "processing":return "Procesando";
    case "packaging": return "Empaquetando";
    case "finished":  return "Completado";
    case "cancelled": return "Cancelado";
    case "error":     return "Error";
  }
}
