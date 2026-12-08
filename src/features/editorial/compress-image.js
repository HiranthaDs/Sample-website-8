"use client";

import { maxImageBytes } from "./config";

const supported = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export async function compressImage(file, maxWidth) {
  if (!supported.has(file.type)) throw new Error("Choose a JPEG, PNG, WebP or AVIF image.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose an image under 20 MB.");
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!image) throw new Error("This image could not be read.");
  const canvas = document.createElement("canvas");

  try {
    if (image.width * image.height > 50_000_000)
      throw new Error("Choose an image under 50 megapixels.");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");
    const longest = Math.max(image.width, image.height);
    let format = "image/webp";
    const fillBackground = () => {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = "source-over";
    };
    for (const size of [maxWidth, Math.round(maxWidth * 0.8), Math.round(maxWidth * 0.6)]) {
      const scale = Math.min(1, size / longest);
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (format === "image/jpeg") fillBackground();
      for (const quality of [0.84, 0.72, 0.58]) {
        const encode = () => new Promise((resolve) => canvas.toBlob(resolve, format, quality));
        let blob = await encode();
        if (format === "image/webp" && blob?.type !== format) {
          format = "image/jpeg";
          fillBackground();
          blob = await encode();
        }
        if (blob?.type !== format) throw new Error("This browser could not compress the image.");
        if (blob.size <= maxImageBytes)
          return { blob, bytes: blob.size, width: canvas.width, height: canvas.height };
      }
    }
    throw new Error("This image could not be compressed enough. Try a smaller image.");
  } finally {
    image.close();
    canvas.width = canvas.height = 1;
  }
}
