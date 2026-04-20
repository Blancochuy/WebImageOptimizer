import { unzipSync, zipSync, type Zippable } from "fflate";
import type {
  IssueEntry,
  OutputFormat,
  ProcessingMetrics,
  SupportedInputFormat,
  ZipArchiveEntry,
} from "@/lib/types";

export const SUPPORTED_INPUT_FORMATS: Record<string, SupportedInputFormat> = {
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
  avif: "avif",
};

export const OUTPUT_EXTENSION: Record<OutputFormat, string> = {
  jpeg: "jpg",
  webp: "webp",
  avif: "avif",
};

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function getExtension(path: string) {
  const parts = path.split(".");
  return parts.length > 1 ? parts.at(-1)?.toLowerCase() ?? "" : "";
}

export function basenameWithoutExtension(path: string) {
  const normalized = path.replace(/\\/g, "/");
  const slashIndex = normalized.lastIndexOf("/");
  const filename =
    slashIndex >= 0 ? normalized.slice(slashIndex + 1) : normalized;
  const dotIndex = filename.lastIndexOf(".");
  return dotIndex >= 0 ? filename.slice(0, dotIndex) : filename;
}

export function withOutputExtension(
  inputPath: string,
  outputFormat: OutputFormat,
) {
  const normalized = inputPath.replace(/\\/g, "/");
  const lastDot = normalized.lastIndexOf(".");

  if (lastDot < 0) {
    return `${normalized}.${OUTPUT_EXTENSION[outputFormat]}`;
  }

  return `${normalized.slice(0, lastDot)}.${OUTPUT_EXTENSION[outputFormat]}`;
}

export function resolveCollision(path: string, occupied: Set<string>) {
  if (!occupied.has(path)) {
    occupied.add(path);
    return path;
  }

  const dotIndex = path.lastIndexOf(".");
  const stem = dotIndex >= 0 ? path.slice(0, dotIndex) : path;
  const ext = dotIndex >= 0 ? path.slice(dotIndex) : "";

  let counter = 1;
  let candidate = `${stem}__optimized-${counter}${ext}`;
  while (occupied.has(candidate)) {
    counter += 1;
    candidate = `${stem}__optimized-${counter}${ext}`;
  }

  occupied.add(candidate);
  return candidate;
}

export async function readFileAsUint8Array(
  file: File,
  onChunk?: (loadedBytes: number, totalBytes: number) => void,
) {
  const reader = file.stream().getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    if (value) {
      chunks.push(value);
      received += value.byteLength;
      onChunk?.(received, file.size);
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return merged;
}

export function unzipEntries(bytes: Uint8Array): ZipArchiveEntry[] {
  const archive = unzipSync(bytes);
  return Object.entries(archive).map(([path, data]) => ({
    path,
    data,
    originalSize: data.byteLength,
    inputFormat: SUPPORTED_INPUT_FORMATS[getExtension(path)],
    supported: Boolean(SUPPORTED_INPUT_FORMATS[getExtension(path)]),
  }));
}

export function zipEntries(entries: Array<{ path: string; data: Uint8Array }>) {
  const payload: Zippable = {};

  for (const entry of entries) {
    payload[entry.path] = [entry.data, { level: 6 }];
  }

  return zipSync(payload, { level: 6 });
}

export function bytesToSize(bytes: number) {
  if (!Number.isFinite(bytes)) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function formatRatio(originalBytes: number, finalBytes: number) {
  if (!originalBytes || finalBytes <= 0) {
    return "0%";
  }

  const savings = ((originalBytes - finalBytes) / originalBytes) * 100;
  return `${savings.toFixed(1)}%`;
}

export function makeDownloadFilename(fileName: string, suffix: string) {
  const stem = basenameWithoutExtension(fileName);
  return `${stem}${suffix}`;
}

export function createObjectUrl(blob: Blob) {
  return URL.createObjectURL(blob);
}

export function buildLogText(
  sourceFileName: string,
  metrics: ProcessingMetrics,
  issues: IssueEntry[],
) {
  const lines = [
    "Client-Side Bulk Image Optimizer log",
    `source_zip=${sourceFileName}`,
    `processed=${metrics.processedFiles}/${metrics.totalFiles}`,
    `original_bytes=${metrics.originalBytes}`,
    `final_bytes=${metrics.finalBytes}`,
    `savings=${formatRatio(metrics.originalBytes, metrics.finalBytes)}`,
    "",
  ];

  if (!issues.length) {
    lines.push("No warnings or errors were recorded.");
  } else {
    for (const issue of issues) {
      lines.push(
        [
          `[${issue.level.toUpperCase()}]`,
          issue.filePath ? `${issue.filePath}:` : "",
          issue.message,
        ]
          .filter(Boolean)
          .join(" "),
      );
    }
  }

  return lines.join("\n");
}

export function createInitialMetrics(): ProcessingMetrics {
  return {
    totalFiles: 0,
    supportedImages: 0,
    processedFiles: 0,
    originalBytes: 0,
    finalBytes: 0,
    bytesRead: 0,
  };
}

export function mergeIssue(
  current: IssueEntry[],
  issue: IssueEntry,
  dedupeKey?: string,
) {
  if (!dedupeKey) {
    return [...current, issue];
  }

  const alreadyPresent = current.some((entry) => entry.key === dedupeKey);
  if (alreadyPresent) {
    return current;
  }

  return [...current, { ...issue, key: dedupeKey }];
}

export function summarizeWarnings(
  fileSize: number,
  totalFiles: number,
): IssueEntry[] {
  const warnings: IssueEntry[] = [];

  if (fileSize > 512 * 1024 * 1024) {
    warnings.push({
      level: "warning",
      message:
        "El ZIP es grande y puede requerir bastante RAM durante la descompresión y recompresión.",
    });
  }

  if (totalFiles > 2000) {
    warnings.push({
      level: "warning",
      message:
        "El lote contiene muchos archivos. La app limitará concurrencia para sostener estabilidad.",
    });
  }

  return warnings;
}

export function sortIssues(issues: IssueEntry[]) {
  const priority = {
    error: 0,
    warning: 1,
    info: 2,
  } as const;

  return [...issues].sort((left, right) => {
    return priority[left.level] - priority[right.level];
  });
}
