import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { maxImageBytes } from "../../src/features/editorial/config";

const source = ["source-image.js", "image-format.js", "compress-image.js"]
  .map((name) =>
    readFileSync(new URL(`../../src/features/editorial/${name}`, import.meta.url), "utf8")
      .replace(/^import .*;\r?$/gm, "")
      .replace(/export (async )?function/g, "$1function"),
  )
  .join("\n");

test("phone image compression preserves orientation, transparency and server-safe output", async ({
  page,
}) => {
  // Run actual browser encoders against source code without adding a public fixture route.
  await page.goto("about:blank");
  await page.addScriptTag({
    content: `const maxImageBytes = ${maxImageBytes};\n${source}\nwindow.compressImage = compressImage; window.webpDimensions = webpDimensions; window.jpegDimensions = jpegDimensions;`,
  });
  const result = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#bf633b";
    ctx.fillRect(200, 200, 1200, 800);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const compressed = await window.compressImage(
      new File([png], "sample.png", { type: "image/png" }),
      960,
    );
    const header = window.webpDimensions(await compressed.blob.arrayBuffer());
    const bitmap = await createImageBitmap(compressed.blob);
    const output = document.createElement("canvas");
    output.width = bitmap.width;
    output.height = bitmap.height;
    output.getContext("2d").drawImage(bitmap, 0, 0);
    const alpha = output.getContext("2d").getImageData(0, 0, 1, 1).data[3];
    bitmap.close();
    // Safari-compatible image-element decode and the JPEG encoder fallback.
    const nativeBitmap = window.createImageBitmap;
    window.createImageBitmap = undefined;
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      return encode.call(this, callback, type === "image/webp" ? "image/png" : type, quality);
    };
    const jpeg = await window.compressImage(
      new File([png], "sample.png", { type: "image/png" }),
      800,
    );
    HTMLCanvasElement.prototype.toBlob = encode;
    window.createImageBitmap = nativeBitmap;
    // Inject an EXIF orientation=6 tag into a synthetic JPEG.
    canvas.width = 120;
    canvas.height = 60;
    canvas.getContext("2d").fillRect(0, 0, 120, 60);
    const raw = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg"));
    const exif = new Uint8Array([
      255, 225, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 18, 1, 3, 0, 1, 0,
      0, 0, 6, 0, 0, 0, 0, 0, 0, 0,
    ]);
    const bytes = new Uint8Array(await raw.arrayBuffer());
    const oriented = await window.compressImage(
      new File([bytes.slice(0, 2), exif, bytes.slice(2)], "rotated.jpg", { type: "image/jpeg" }),
      960,
    );
    return {
      width: compressed.width,
      height: compressed.height,
      bytes: compressed.bytes,
      header,
      alpha,
      fallback: jpeg.blob.type,
      fallbackHeader: window.jpegDimensions(await jpeg.blob.arrayBuffer()),
      oriented: { width: oriented.width, height: oriented.height },
    };
  });
  expect(result.width).toBe(960);
  expect(result.height).toBe(720);
  expect(result.bytes).toBeLessThanOrEqual(maxImageBytes);
  expect(result.header).toEqual({ width: 960, height: 720 });
  expect(result.alpha).toBe(0);
  expect(result.fallback).toBe("image/jpeg");
  expect(result.fallbackHeader).toEqual({ width: 800, height: 600 });
  expect(result.oriented).toEqual({ width: 60, height: 120 });
});
