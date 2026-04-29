export type OutputFormat = "jpeg" | "webp" | "avif";
export type SupportedInputFormat = "jpeg" | "png" | "webp" | "avif";

export type ProcessingPhase =
  | "idle"
  | "validated"
  | "reading"
  | "processing"
  | "packaging"
  | "finished"
  | "cancelled"
  | "error";

export type IssueLevel = "info" | "warning" | "error";

export interface OptimizationSettings {
  autoMode: boolean;
  outputFormat: OutputFormat;
  quality: number;
  preserveExif: boolean;
  lossless: boolean;
}

export interface IssueEntry {
  level: IssueLevel;
  message: string;
  filePath?: string;
  key?: string;
}

export interface ProcessingMetrics {
  totalFiles: number;
  supportedImages: number;
  processedFiles: number;
  originalBytes: number;
  finalBytes: number;
  bytesRead: number;
}

export interface ZipArchiveEntry {
  path: string;
  data: Uint8Array;
  originalSize: number;
  inputFormat?: SupportedInputFormat;
  supported: boolean;
}

export interface WorkerOptimizeRequest {
  id: number;
  buffer: ArrayBuffer;
  inputFormat: SupportedInputFormat;
  outputFormat: OutputFormat;
  quality: number;
  lossless: boolean;
}

export interface WorkerOptimizeSuccess {
  id: number;
  ok: true;
  buffer: ArrayBuffer;
}

export interface WorkerOptimizeFailure {
  id: number;
  ok: false;
  error: string;
}

export type WorkerOptimizeResponse =
  | WorkerOptimizeSuccess
  | WorkerOptimizeFailure;
