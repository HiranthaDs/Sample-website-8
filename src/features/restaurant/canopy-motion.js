/* Paint the same textured cutout at three canopy depths. Each vertical strip
   follows the preceding one, so wind travels from the stem to the softer tip. */
const frondUrl = "/images/food-hut/coconut-frond.webp";
const tiers = [
  { count: 16, span: 1.1, shade: 0.51, inset: -0.18 },
  { count: 10, span: 0.94, shade: 0.25, inset: 0.02 },
  { count: 6, span: 0.82, shade: 0, inset: 0.08 },
];

function shadeCutout(image, darkness) {
  if (!darkness) return image;
  const surface = document.createElement("canvas");
  surface.width = image.width;
  surface.height = image.height;
  const brush = surface.getContext("2d");
  brush.drawImage(image, 0, 0);
  brush.globalCompositeOperation = "source-atop";
  brush.fillStyle = "rgba(11,38,26," + darkness + ")";
  brush.fillRect(0, 0, surface.width, surface.height);
  return surface;
}

function paintFrond(ctx, texture, length, phase, landing, strips) {
  const step = length / strips;
  const source = texture.width / strips;
  const height = (length * texture.height) / texture.width;
  let last = 0;
  for (let i = 1; i <= strips; i++) {
    const t = i / strips;
    const bend = t * t * length * (0.065 * Math.sin(phase - 2.8 * t) - landing * 0.11);
    // Skew keeps neighbouring strip edges joined as the rib bends.
    ctx.save();
    ctx.transform(1, (bend - last) / step, 0, 1, (i - 1) * step, last);
    ctx.drawImage(
      texture,
      (i - 1) * source,
      0,
      source,
      texture.height,
      0,
      -height / 2,
      step + 0.35,
      height,
    );
    ctx.restore();
    last = bend;
  }
}

export function createCanopy(canvas) {
  const ctx = canvas.getContext("2d");
  const image = new Image();
  image.src = frondUrl;
  let textures, frame, started, lastPaint;

  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (!ctx || !image.complete || !image.naturalWidth || now - lastPaint < 30) return;
    lastPaint = now;
    textures ??= tiers.map((tier) => shadeCutout(image, tier.shade));
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const pixelRatio = Math.min(devicePixelRatio, 1.5);
    const width = Math.round(w * pixelRatio),
      height = Math.round(h * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const elapsed = now - started;
    tiers.forEach(({ count, span, inset }, depth) => {
      for (let i = 0; i < count; i++) {
        const right = (i + depth) % 2 === 1;
        const row = (i + 0.45) / count;
        const seed = i * 2.37 + depth * 1.83;
        const mobileZoom = w < 650 ? 1.45 : 1;
        const length =
          Math.min(w * 1.14, Math.max(w * (w > h ? 0.79 : 1.04), h * 0.49)) * span * mobileZoom;
        const progress = Math.min(1, Math.max(0, (elapsed - row * 240 - depth * 60) / 820));
        const lift = (1 - progress) ** 2.8;
        const phase = elapsed / 720 + seed;
        const x = w * (inset + 0.035 * Math.sin(seed) - (mobileZoom - 1) * 0.55);
        ctx.save();
        ctx.translate(right ? w - x : x, h * row - lift * (h + length * 0.55));
        ctx.scale(right ? -1 : 1, 1 + 0.035 * Math.sin(phase * 1.36));
        ctx.rotate(0.27 * Math.sin(seed) + 0.065 * Math.sin(phase) - lift * 0.2);
        paintFrond(ctx, textures[depth], length, phase, lift, 8 + depth * 4);
        ctx.restore();
      }
    });
  }
  function stop() {
    cancelAnimationFrame(frame);
  }
  function start() {
    stop();
    started = performance.now();
    lastPaint = -Infinity;
    if (ctx) paint(started);
  }
  return { start, stop };
}
