import { afterEach, describe, expect, it, vi } from "vitest";
import { compressImage } from "../../src/features/editorial/compress-image";
import { sourceDimensions } from "../../src/features/editorial/source-image";

const file = (type = "image/jpeg", header = new ArrayBuffer(0)) => ({
  type,
  name: "test.jpg",
  size: 1024,
  slice: () => ({ arrayBuffer: async () => header }),
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function canvasSetup(encode) {
  const image = { width: 4000, height: 3000, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(image));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    fillRect: vi.fn(),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    function (callback, format, quality) {
      callback(encode(format, quality));
    },
  );
  return image;
}
describe("Image compression limits and lifecycle", () => {
  it("reads oversized PNG dimensions before allocating decoded pixels", async () => {
    const header = new ArrayBuffer(24);
    const view = new DataView(header);
    view.setUint32(0, 0x89504e47);
    view.setUint32(12, 0x49484452);
    view.setUint32(16, 10000);
    view.setUint32(20, 10000);
    const bitmap = vi.fn();
    vi.stubGlobal("createImageBitmap", bitmap);
    expect(sourceDimensions(header)).toEqual({ width: 10000, height: 10000 });
    await expect(compressImage(file("image/png", header), 960)).rejects.toThrow(/50 megapixels/);
    expect(bitmap).not.toHaveBeenCalled();
  });
  it("preserves resolution for an image within the hard cap and releases the bitmap", async () => {
    const image = canvasSetup(
      (format, quality) =>
        new Blob([new Uint8Array(quality > 0.8 ? 170000 : 150000)], { type: format }),
    );
    const result = await compressImage(file(), 960);
    expect(result.width).toBe(960);
    expect(result.height).toBe(720);
    expect(result.bytes).toBe(170000);
    expect(image.close).toHaveBeenCalledOnce();
  });
  it("falls back to JPEG when WebP encoding is unavailable", async () => {
    canvasSetup(
      (format) =>
        new Blob([new Uint8Array(100)], { type: format === "image/webp" ? "image/png" : format }),
    );
    const result = await compressImage(file(), 800);
    expect(result.blob.type).toBe("image/jpeg");
    expect(result.whiteBackground).toBe(true);
  });
  it("releases resources when cancelled during encoding", async () => {
    const controller = new AbortController();
    const image = canvasSetup((format) => {
      controller.abort();
      return new Blob(["x"], { type: format });
    });
    await expect(compressImage(file(), 800, { signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(image.close).toHaveBeenCalledOnce();
  });
  it("gives actionable errors for phone HEIC photos, empty files and invalid bounds", async () => {
    await expect(compressImage(file("image/heic"), 960)).rejects.toThrow(/exporting as JPEG/);
    await expect(compressImage({ ...file(), size: 0 }, 960)).rejects.toThrow(/non-empty/);
    await expect(compressImage(file(), 9000)).rejects.toThrow(/size limit/);
  });
});
