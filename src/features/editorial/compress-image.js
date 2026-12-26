"use client";

import { maxImageBytes } from "./config";
import { sourceDimensions } from "./source-image";

const supported = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const maxPixels = 50_000_000;
function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException("Image processing cancelled.", "AbortError");
}
async function decode(file, known, maxWidth, signal) {
  if (typeof createImageBitmap === "function") {
    try {
      // One resize axis preserves EXIF-oriented aspect ratio without upscaling.
      const options = { imageOrientation: "from-image" };
      if (known?.width > maxWidth && known?.height > maxWidth)
        Object.assign(options, { resizeWidth: maxWidth, resizeQuality: "high" });
      const bitmap = await createImageBitmap(file, options);
      return {
        image: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      checkAbort(signal);
    }
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      const abort = () => {
        image.src = "";
        reject(new DOMException("Image processing cancelled.", "AbortError"));
      };
      const cleanup = () => signal?.removeEventListener("abort", abort);
      image.onload = () => {
        cleanup();
        resolve();
      };
      image.onerror = () => {
        cleanup();
        reject(new Error("This image could not be read. Export it as JPEG or PNG and try again."));
      };
      signal?.addEventListener("abort", abort, { once: true });
      image.src = url;
    });
    return {
      image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => {
        image.src = "";
        URL.revokeObjectURL(url);
      },
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Encode a metadata-free derivative. The editor processes sources sequentially. */
export async function compressImage(file, maxWidth, { signal } = {}) {
  checkAbort(signal);
  if (/heic|heif/i.test(file.type + " " + file.name))
    throw new Error("HEIC/HEIF photos need exporting as JPEG or PNG first.");
  if (!supported.has(file.type)) throw new Error("Choose a JPEG, PNG, WebP or AVIF image.");
  if (!file.size || file.size > 20 * 1024 * 1024)
    throw new Error("Choose a non-empty image under 20 MB.");
  if (!Number.isInteger(maxWidth) || maxWidth < 1 || maxWidth > 4096)
    throw new Error("Invalid image size limit.");
  const known = sourceDimensions(await file.slice(0, 256 * 1024).arrayBuffer());
  if (known && (!known.width || !known.height || known.width * known.height > maxPixels))
    throw new Error("Choose an image under 50 megapixels.");
  checkAbort(signal);
  const decoded = await decode(file, known, maxWidth, signal);
  const canvas = document.createElement("canvas");
  try {
    checkAbort(signal);
    if (!decoded.width || !decoded.height || decoded.width * decoded.height > maxPixels)
      throw new Error("Choose an image under 50 megapixels.");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");
    const targetBytes = Math.min(
      maxImageBytes,
      (maxWidth <= 800 ? 100 : maxWidth <= 960 ? 120 : 180) * 1024,
    );
    const longest = Math.max(decoded.width, decoded.height);
    let format = "image/webp";
    const fill = () => {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = "source-over";
    };
    for (const size of new Set([
      maxWidth,
      Math.round(maxWidth * 0.8),
      Math.round(maxWidth * 0.6),
    ])) {
      checkAbort(signal);
      const scale = Math.min(1, size / longest);
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
      if (format === "image/jpeg") fill();
      let best = null;
      for (const quality of [0.86, 0.78, 0.7, 0.62]) {
        checkAbort(signal);
        const encode = () => new Promise((resolve) => canvas.toBlob(resolve, format, quality));
        let blob = await encode();
        checkAbort(signal);
        if (format === "image/webp" && blob?.type !== format) {
          format = "image/jpeg";
          fill();
          blob = await encode();
          checkAbort(signal);
        }
        if (!blob?.size || blob.type !== format)
          throw new Error("This browser could not compress the image.");
        const result = {
          blob,
          bytes: blob.size,
          width: canvas.width,
          height: canvas.height,
          format,
          whiteBackground: format === "image/jpeg",
        };
        if (blob.size <= targetBytes) return result;
        if (!best && blob.size <= maxImageBytes) best = result;
      }
      // Preserve detail when only the soft budget is exceeded; the hard cap still applies.
      if (best) return best;
    }
    throw new Error("This image could not be compressed enough. Try a smaller image.");
  } finally {
    decoded.release();
    canvas.width = canvas.height = 1;
  }
}
