/** Read canvas-produced WebP dimensions, allowing color profiles and transparency. */
export function webpDimensions(buffer) {
  const data = new DataView(buffer);
  const tag = (offset) => String.fromCharCode(...new Uint8Array(buffer, offset, 4));
  if (
    data.byteLength < 25 ||
    tag(0) !== "RIFF" ||
    tag(8) !== "WEBP" ||
    data.getUint32(4, true) !== data.byteLength - 8
  )
    return null;

  let dimensions = null;
  let extended = null;
  let alpha = false;
  let flags = 0;
  let colorProfile = false;
  for (let offset = 12; offset < data.byteLength;) {
    if (offset + 8 > data.byteLength) return null;
    const chunk = tag(offset);
    const length = data.getUint32(offset + 4, true);
    const start = offset + 8;
    offset = start + length + (length % 2);
    if (offset > data.byteLength) return null;
    switch (chunk) {
      case "VP8X":
        if (
          extended ||
          dimensions ||
          start !== 20 ||
          length !== 10 ||
          (data.getUint32(start) & 0xcfffffff) !== 0
        )
          return null;
        flags = data.getUint8(start);
        extended = {
          width: 1 + (data.getUint32(start + 4, true) & 0xffffff),
          height: 1 + (data.getUint32(start + 6, true) >>> 8),
        };
        break;
      case "ICCP":
        if (
          !extended ||
          !(flags & 0x20) ||
          colorProfile ||
          dimensions ||
          alpha ||
          length < 128 ||
          data.getUint32(start) !== length ||
          tag(start + 36) !== "acsp"
        )
          return null;
        colorProfile = true;
        break;
      case "ALPH":
        if (!extended || !(flags & 0x10) || dimensions || alpha || length < 2) return null;
        alpha = true;
        break;
      case "VP8 ":
        if (
          dimensions ||
          length < 11 ||
          data.getUint8(start + 3) !== 0x9d ||
          data.getUint8(start + 4) !== 0x01 ||
          data.getUint8(start + 5) !== 0x2a
        )
          return null;
        dimensions = {
          width: data.getUint16(start + 6, true) & 0x3fff,
          height: data.getUint16(start + 8, true) & 0x3fff,
        };
        break;
      case "VP8L": {
        if (dimensions || alpha || length < 6 || data.getUint8(start) !== 0x2f) return null;
        const packed = data.getUint32(start + 1, true);
        dimensions = { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
        break;
      }
      default:
        return null;
    }
  }
  if (
    !dimensions ||
    !dimensions.width ||
    !dimensions.height ||
    Boolean(flags & 0x20) !== colorProfile ||
    (extended && (extended.width !== dimensions.width || extended.height !== dimensions.height))
  )
    return null;
  return dimensions;
}

/** Read dimensions from a browser-encoded JPEG without decoding its pixels. */
export function jpegDimensions(buffer) {
  const data = new DataView(buffer);
  if (
    data.byteLength < 16 ||
    data.getUint16(0) !== 0xffd8 ||
    data.getUint16(data.byteLength - 2) !== 0xffd9
  )
    return null;

  let dimensions = null;
  for (let offset = 2; offset + 4 < data.byteLength;) {
    if (data.getUint8(offset++) !== 0xff) return null;
    const marker = data.getUint8(offset++);
    const length = data.getUint16(offset);
    if (length < 2 || offset + length >= data.byteLength) return null;
    if (marker === 0xda) return dimensions;
    if (marker === 0xe1 || marker === 0xed || marker === 0xfe) return null;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (dimensions || length < 8 || data.getUint8(offset + 2) !== 8) return null;
      const height = data.getUint16(offset + 3);
      const width = data.getUint16(offset + 5);
      if (!width || !height) return null;
      dimensions = { width, height };
    }
    offset += length;
  }
  return null;
}
