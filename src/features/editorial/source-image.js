/** Inspect a bounded header before decoding. Unknown formats stay decoder-validated. */
export function sourceDimensions(buffer) {
  const view = new DataView(buffer);
  const tag = (offset) => String.fromCharCode(...new Uint8Array(buffer, offset, 4));
  if (view.byteLength >= 24 && view.getUint32(0) === 0x89504e47 && tag(12) === "IHDR")
    return { width: view.getUint32(16), height: view.getUint32(20) };
  if (view.byteLength >= 30 && tag(0) === "RIFF" && tag(8) === "WEBP") {
    const type = tag(12);
    if (type === "VP8X")
      return {
        width: 1 + (view.getUint32(24, true) & 0xffffff),
        height: 1 + (view.getUint32(26, true) >>> 8),
      };
    if (type === "VP8 ")
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    if (type === "VP8L" && view.getUint8(20) === 0x2f) {
      const packed = view.getUint32(21, true);
      return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
    }
  }
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  for (let offset = 2; offset + 4 <= view.byteLength;) {
    if (view.getUint8(offset++) !== 0xff) return null;
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
    if (offset + 3 > view.byteLength) return null;
    const marker = view.getUint8(offset++);
    if (marker === 0xda || marker === 0xd9) return null;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > view.byteLength) return null;
    if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8)
      return { height: view.getUint16(offset + 3), width: view.getUint16(offset + 5) };
    offset += length;
  }
  return null;
}
