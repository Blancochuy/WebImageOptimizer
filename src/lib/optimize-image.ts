import type {
  OutputFormat,
  SupportedInputFormat,
  WorkerOptimizeResponse,
} from "@/lib/types";

const MIME_BY_FORMAT: Record<OutputFormat, string> = {
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
};

function clampQuality(quality: number) {
  return Math.max(0.4, Math.min(0.95, quality / 100));
}

async function drawToCanvas(buffer: ArrayBuffer, inputFormat: SupportedInputFormat) {
  const mimeType =
    inputFormat === "jpeg"
      ? "image/jpeg"
      : inputFormat === "png"
        ? "image/png"
        : inputFormat === "webp"
          ? "image/webp"
          : "image/avif";

  const blob = new Blob([buffer], { type: mimeType });
  const bitmap = await createImageBitmap(blob);

  if ("OffscreenCanvas" in globalThis) {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d", {
      alpha: true,
      willReadFrequently: false,
    });

    if (!context) {
      throw new Error("No fue posible crear el contexto de dibujo.");
    }

    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  }

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", {
    alpha: true,
    willReadFrequently: false,
  });

  if (!context) {
    bitmap.close();
    throw new Error("No fue posible crear el contexto de dibujo.");
  }

  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

async function canvasToArrayBuffer(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  outputFormat: OutputFormat,
  quality: number,
  lossless: boolean,
) {
  const mimeType = MIME_BY_FORMAT[outputFormat];
  const encodeQuality = lossless ? 1 : clampQuality(quality);

  if ("convertToBlob" in canvas) {
    const blob = await canvas.convertToBlob({
      type: mimeType,
      quality: encodeQuality,
    });
    return blob.arrayBuffer();
  }

  return new Promise<ArrayBuffer>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error(`El navegador no pudo codificar ${mimeType}.`));
          return;
        }

        resolve(await blob.arrayBuffer());
      },
      mimeType,
      encodeQuality,
    );
  });
}

export async function optimizeImageInBrowser(input: {
  id: number;
  buffer: ArrayBuffer;
  inputFormat: SupportedInputFormat;
  outputFormat: OutputFormat;
  quality: number;
  lossless: boolean;
}): Promise<WorkerOptimizeResponse> {
  try {
    const canvas = await drawToCanvas(input.buffer, input.inputFormat);
    const encoded = await canvasToArrayBuffer(
      canvas,
      input.outputFormat,
      input.quality,
      input.lossless,
    );

    return {
      id: input.id,
      ok: true,
      buffer: encoded,
    };
  } catch (error) {
    return {
      id: input.id,
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "La codificacion en navegador fallo.",
    };
  }
}
