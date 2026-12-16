import { encodeCanvas, type StillEncoding } from "./stillEncoder";

export interface ProcessOptions {
  fileName: string;
  imageSize: number;
  /** 0-1 */
  webpQuality: number;
  /** Black sticker outline thickness in output pixels, 0 = off */
  outlineSize?: number;
  /** Part of the frame that is pictured (0-1 screen fractions); outside it is dropped, so corner HUD never ends up in the picture */
  area?: { x: number; y: number; width: number; height: number };
  /** File format, from the file name's extension */
  encoding: StillEncoding;
}

/** A processed picture, or why there is none: "empty" = no subject on the green screen, "failed" = it could not be made */
export type ProcessResult = { data: string; fileName: string } | { data: null; fileName: string; reason: "empty" | "failed" };

export type CaptureArea = NonNullable<ProcessOptions["area"]>;

/** Measuring only needs the box, so it reads a half size copy (4x fewer pixels) */
const MEASURE_SCALE = 0.5;

// Canvases are reused across pictures: new screen sized canvases for every shot pile up memory over a long run
const pool = new Map<string, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>();

/** `readBack`: pixels are read with getImageData, so the canvas stays in CPU memory instead of a GPU readback every time */
function pooled(name: string, width: number, height: number, readBack = false) {
  let entry = pool.get(name);
  if (!entry) {
    const canvas = document.createElement("canvas");
    entry = { canvas, ctx: canvas.getContext("2d", { willReadFrequently: readBack })! };
    pool.set(name, entry);
  }
  // Setting the size clears the canvas and resets the context state (composite mode, smoothing)
  entry.canvas.width = width;
  entry.canvas.height = height;
  return entry;
}

/** Keys the green screen out of a copy of the pictured part of the frame (`area`, the whole frame without one), scaled by `scale`.
 * Bounds = what is left, in pixels of that copy */
function keyGreenScreen(canvas: HTMLCanvasElement, area?: CaptureArea, scale = 1) {
  const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
  const sx = area ? Math.floor(clamp01(area.x) * canvas.width) : 0;
  const sy = area ? Math.floor(clamp01(area.y) * canvas.height) : 0;
  const sw = area ? Math.max(1, Math.min(canvas.width, Math.ceil(clamp01(area.x + area.width) * canvas.width)) - sx) : canvas.width;
  const sh = area ? Math.max(1, Math.min(canvas.height, Math.ceil(clamp01(area.y + area.height) * canvas.height)) - sy) : canvas.height;
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  const { canvas: workCanvas, ctx } = pooled("key", width, height, true);
  ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;

  // The lit sphere is never pure green: key against the colour sampled at the edges of the pictured part
  const sampleAt = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    return [pixels[idx], pixels[idx + 1], pixels[idx + 2]];
  };
  const inset = Math.min(Math.round(12 * scale), Math.floor(width / 4), Math.floor(height / 4));
  const right = width - 1 - inset;
  const bottom = height - 1 - inset;
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  const samples = [
    sampleAt(inset, inset),
    sampleAt(right, inset),
    sampleAt(inset, bottom),
    sampleAt(right, bottom),
    sampleAt(midX, inset),
    sampleAt(midX, bottom),
    sampleAt(inset, midY),
    sampleAt(right, midY),
  ].filter(([r, g, b]) => g > r && g > b);

  let bgR = 0;
  let bgG = 255;
  let bgB = 0;
  if (samples.length > 0) {
    bgR = samples.reduce((sum, s) => sum + s[0], 0) / samples.length;
    bgG = samples.reduce((sum, s) => sum + s[1], 0) / samples.length;
    bgB = samples.reduce((sum, s) => sum + s[2], 0) / samples.length;
  }

  const tolerance = 70;
  const tolSq = tolerance * tolerance;

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    if (dr * dr + dg * dg + db * db < tolSq || (g > 110 && g > r * 1.8 && g > b * 1.8)) {
      pixels[i + 3] = 0;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { workCanvas, bounds: findContentBounds(pixels, width, height), origin: { sx, sy, sw, sh, width, height } };
}

/** Where the subject is on screen (0-1 fractions of the frame), for cameras that frame it themselves; null = nothing in the area */
export function measureSubject(canvas: HTMLCanvasElement, area?: CaptureArea) {
  const { bounds, origin } = keyGreenScreen(canvas, area, MEASURE_SCALE);
  if (!bounds) return null;
  const toX = (x: number) => (origin.sx + (x * origin.sw) / origin.width) / canvas.width;
  const toY = (y: number) => (origin.sy + (y * origin.sh) / origin.height) / canvas.height;
  return { left: toX(bounds.left), top: toY(bounds.top), right: toX(bounds.right + 1), bottom: toY(bounds.bottom + 1) };
}

/** Green screen frame -> keyed, cropped, square WebP or AVIF data URI */
export async function captureAndProcessScreenshot(options: ProcessOptions, canvas: HTMLCanvasElement): Promise<ProcessResult> {
  const { fileName, imageSize, webpQuality, outlineSize, area, encoding } = options;

  try {
    const { workCanvas, bounds } = keyGreenScreen(canvas, area);
    if (!bounds) return { data: null, fileName, reason: "empty" };

    const sourceWidth = bounds.right - bounds.left + 1;
    const sourceHeight = bounds.bottom - bounds.top + 1;
    // A subject filling the screen is far bigger than the picture: shrink it to twice the picture first, so the
    // outline passes draw a few hundred pixels instead of the full screen size
    const shrink = Math.min(1, (imageSize * 2) / Math.max(sourceWidth, sourceHeight));
    const cropWidth = Math.max(1, Math.round(sourceWidth * shrink));
    const cropHeight = Math.max(1, Math.round(sourceHeight * shrink));

    const crop = pooled("crop", cropWidth, cropHeight);
    let cropCanvas = crop.canvas;
    const cropCtx = crop.ctx;
    cropCtx.imageSmoothingEnabled = true;
    cropCtx.imageSmoothingQuality = "high";
    cropCtx.drawImage(workCanvas, bounds.left, bounds.top, sourceWidth, sourceHeight, 0, 0, cropWidth, cropHeight);

    if (outlineSize && outlineSize > 0) {
      const preScale = imageSize / Math.max(cropWidth, cropHeight);
      const radius = Math.min(Math.max(Math.round(outlineSize / preScale), 1), 80);
      cropCanvas = addStickerOutline(cropCanvas, radius);
    }

    const { canvas: outCanvas, ctx: outCtx } = pooled("final", imageSize, imageSize);

    const finalW = cropCanvas.width;
    const finalH = cropCanvas.height;
    const scale = Math.min(imageSize / finalW, imageSize / finalH);
    const scaledW = Math.round(finalW * scale);
    const scaledH = Math.round(finalH * scale);
    const offsetX = Math.round((imageSize - scaledW) / 2);
    const offsetY = Math.round((imageSize - scaledH) / 2);

    outCtx.drawImage(cropCanvas, 0, 0, finalW, finalH, offsetX, offsetY, scaledW, scaledH);

    const data = await encodeCanvas(outCanvas, encoding, webpQuality);
    return data ? { data, fileName } : { data: null, fileName, reason: "failed" };
  } catch (err) {
    console.error("Screenshot processing error:", err);
    return { data: null, fileName, reason: "failed" };
  }
}

/** Outline centred on the silhouette edge: half dilated outward, half painted inward */
function addStickerOutline(source: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const half = Math.max(1, Math.round(radius / 2));

  const { canvas: silhouette, ctx: silCtx } = pooled("silhouette", source.width, source.height);
  silCtx.drawImage(source, 0, 0);
  silCtx.globalCompositeOperation = "source-in";
  silCtx.fillStyle = "#000000";
  silCtx.fillRect(0, 0, silhouette.width, silhouette.height);

  const { canvas: out, ctx } = pooled("outline", source.width + half * 2, source.height + half * 2);
  const rings = [half, Math.max(1, Math.round(half * 0.5))];
  const steps = 24;
  for (const ring of rings) {
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      ctx.drawImage(silhouette, half + Math.cos(angle) * ring, half + Math.sin(angle) * ring);
    }
  }
  ctx.drawImage(source, half, half);

  const { canvas: eroded, ctx: erodedCtx } = pooled("eroded", silhouette.width, silhouette.height);
  erodedCtx.drawImage(silhouette, 0, 0);
  erodedCtx.globalCompositeOperation = "destination-in";
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    erodedCtx.drawImage(silhouette, Math.cos(angle) * half, Math.sin(angle) * half);
  }

  const { canvas: band, ctx: bandCtx } = pooled("band", silhouette.width, silhouette.height);
  bandCtx.drawImage(silhouette, 0, 0);
  bandCtx.globalCompositeOperation = "destination-out";
  bandCtx.drawImage(eroded, 0, 0);

  ctx.drawImage(band, half, half);
  return out;
}

/** Bounding box of non transparent pixels (+2px pad) */
function findContentBounds(pixels: Uint8ClampedArray, width: number, height: number): { left: number; top: number; right: number; bottom: number } | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (pixels[row + x * 4 + 3] === 0) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (top === height) top = y;
      bottom = y;
    }
  }

  if (right < 0) return null;

  const pad = 2;
  return {
    left: Math.max(0, left - pad),
    top: Math.max(0, top - pad),
    right: Math.min(width - 1, right + pad),
    bottom: Math.min(height - 1, bottom + pad),
  };
}
