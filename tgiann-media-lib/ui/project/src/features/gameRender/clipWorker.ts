/// <reference lib="webworker" />
import { muxAnimatedWebp, type WebpFrame } from "./webpMux";

// Keying runs while the clip is still recording (frames arrive one by one), the crop, shadow, encode and mux
// run after the last frame; nothing here touches the NUI main thread every NUI shares
const ctx = self as unknown as DedicatedWorkerGlobalScope;

export interface ClipJobOptions {
  maxSize: number;
  /** 0-1 */
  webpQuality: number;
  shadowSize: number;
  /** Clay look: the subject is repainted in this colour, its brightness kept as shading; null keeps the real colours */
  tint: [number, number, number] | null;
}

export type ClipWorkerRequest =
  | { type: "begin"; options: ClipJobOptions }
  | { type: "frame"; bitmap: ImageBitmap; time: number }
  | { type: "end"; time: number };

export type ClipWorkerResponse = { type: "done"; webp: ArrayBuffer | null };

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface KeyedFrame {
  bitmap: ImageBitmap;
  time: number;
  /** Tiny copy of the keyed frame, compared to find repeated frames */
  signature: Uint8ClampedArray | null;
}

interface Job {
  options: ClipJobOptions;
  frames: KeyedFrame[];
  background: [number, number, number] | null;
  bounds: Box | null;
  queue: Promise<void>;
}

/** Colour distance to the backdrop: below KEY_LOW is backdrop, above KEY_HIGH is subject, between fades out */
const KEY_LOW = 60;
const KEY_HIGH = 110;
/** Pixels fainter than this do not grow the crop (soft edge noise) */
const BOUNDS_ALPHA = 48;
const CROP_PAD = 2;
const MIN_FRAME_MS = 20;
/** Clay shading: the darkest part keeps this share of the tint, so black clothes stay readable grey */
const CLAY_FLOOR = 0.32;
const CLAY_GAMMA = 0.85;
const SIGNATURE_SIZE = 48;
/** A frame this close to the last kept one (mean difference over the subject, 0-255) is dropped, its time goes to that frame */
const DUPLICATE_DIFF = 2;
/** Every frame this close to the first one: the animation stands still and is saved as a single picture */
const STILL_DIFF = 4;

let job: Job | null = null;

const canvases = new Map<string, { canvas: OffscreenCanvas; c2d: OffscreenCanvasRenderingContext2D }>();

function pooled(name: string, width: number, height: number, readBack = false) {
  let entry = canvases.get(name);
  if (!entry) {
    const canvas = new OffscreenCanvas(width, height);
    const c2d = canvas.getContext("2d", { willReadFrequently: readBack });
    if (!c2d) return null;
    entry = { canvas, c2d };
    canvases.set(name, entry);
  }
  entry.canvas.width = width;
  entry.canvas.height = height;
  return entry;
}

/** The lit backdrop is never pure green: average of the green looking samples along the edges, pure green without any */
function sampleBackground(pixels: Uint8ClampedArray, width: number, height: number): [number, number, number] {
  const inset = Math.min(8, Math.floor(width / 4), Math.floor(height / 4));
  const right = width - 1 - inset;
  const bottom = height - 1 - inset;
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  const points = [
    [inset, inset],
    [right, inset],
    [inset, bottom],
    [right, bottom],
    [midX, inset],
    [midX, bottom],
    [inset, midY],
    [right, midY],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (const [x, y] of points) {
    const i = (y * width + x) * 4;
    if (pixels[i + 1] <= pixels[i] || pixels[i + 1] <= pixels[i + 2]) continue;
    r += pixels[i];
    g += pixels[i + 1];
    b += pixels[i + 2];
    count++;
  }
  return count > 0 ? [r / count, g / count, b / count] : [0, 255, 0];
}

/** Shade (0-1) of a pixel for the clay look, from its luminance */
const CLAY_SHADES = Float32Array.from({ length: 256 }, (_, luma) => CLAY_FLOOR + (1 - CLAY_FLOOR) * Math.pow(luma / 255, CLAY_GAMMA));

/** Soft chroma key in place; edge pixels lose their green spill, `tint` repaints the subject. Returns the box of the visible subject */
function keyPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  background: [number, number, number],
  tint: [number, number, number] | null,
): Box | null {
  const [bgR, bgG, bgB] = background;
  const lowSq = KEY_LOW * KEY_LOW;
  const highSq = KEY_HIGH * KEY_HIGH;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const distSq = dr * dr + dg * dg + db * db;

      if (distSq <= lowSq || (g > 110 && g > r * 1.8 && g > b * 1.8)) {
        pixels[i + 3] = 0;
        continue;
      }
      if (distSq < highSq) {
        pixels[i + 3] = Math.round(255 * ((Math.sqrt(distSq) - KEY_LOW) / (KEY_HIGH - KEY_LOW)));
        const cap = Math.max(r, b);
        if (g > cap) pixels[i + 1] = cap;
      }
      if (tint) {
        const luma = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
        const shade = CLAY_SHADES[luma];
        pixels[i] = tint[0] * shade;
        pixels[i + 1] = tint[1] * shade;
        pixels[i + 2] = tint[2] * shade;
      }
      if (pixels[i + 3] < BOUNDS_ALPHA) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }

  return right < 0 ? null : { left, top, right, bottom };
}

function unionBox(a: Box | null, b: Box | null): Box | null {
  if (!a) return b;
  if (!b) return a;
  return {
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

function keyFrame(current: Job, bitmap: ImageBitmap, time: number) {
  const work = pooled("key", bitmap.width, bitmap.height, true);
  if (!work) {
    bitmap.close();
    return;
  }
  work.c2d.drawImage(bitmap, 0, 0);
  bitmap.close();

  const image = work.c2d.getImageData(0, 0, work.canvas.width, work.canvas.height);
  current.background ??= sampleBackground(image.data, image.width, image.height);
  current.bounds = unionBox(current.bounds, keyPixels(image.data, image.width, image.height, current.background, current.options.tint));
  work.c2d.putImageData(image, 0, 0);
  const signature = signatureOf(work.canvas);
  current.frames.push({ bitmap: work.canvas.transferToImageBitmap(), time, signature });
}

function signatureOf(source: OffscreenCanvas) {
  const small = pooled("signature", SIGNATURE_SIZE, SIGNATURE_SIZE, true);
  if (!small) return null;
  small.c2d.drawImage(source, 0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE);
  return small.c2d.getImageData(0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE).data;
}

/** Mean difference of two signatures over the pixels the subject covers in either one */
function frameDiff(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    const alpha = Math.max(a[i + 3], b[i + 3]);
    if (alpha === 0) continue;
    const color = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
    sum += (color * alpha) / 255 + Math.abs(a[i + 3] - b[i + 3]);
    count++;
  }
  return count === 0 ? 0 : sum / count;
}

/** Frame durations from the capture times; the last frame lasts until the clip end */
function frameDurations(frames: KeyedFrame[], endTime: number) {
  return frames.map((frame, index) => {
    const next = index + 1 < frames.length ? frames[index + 1].time : endTime;
    return Math.max(MIN_FRAME_MS, next - frame.time);
  });
}

/** Frames worth encoding: one for a still animation, otherwise repeats fold into the frame before them */
function keptFrames(frames: KeyedFrame[], durations: number[]) {
  const first = frames[0].signature;
  const still = first !== null && frames.every((frame) => frame.signature !== null && frameDiff(first, frame.signature) < STILL_DIFF);
  if (still) {
    const total = durations.reduce((sum, duration) => sum + duration, 0);
    return { still, kept: [{ frame: frames[Math.floor(frames.length / 2)], duration: total }] };
  }

  const kept: { frame: KeyedFrame; duration: number }[] = [];
  frames.forEach((frame, index) => {
    const last = kept.at(-1);
    if (last?.frame.signature && frame.signature && frameDiff(last.frame.signature, frame.signature) < DUPLICATE_DIFF) {
      last.duration += durations[index];
      return;
    }
    kept.push({ frame, duration: durations[index] });
  });
  return { still, kept };
}

async function finish(current: Job, endTime: number): Promise<ArrayBuffer | null> {
  const { frames, bounds, options } = current;
  if (!bounds || frames.length === 0) return null;
  // Bitmaps of the main thread can resolve out of order
  frames.sort((a, b) => a.time - b.time);

  const sourceW = frames[0].bitmap.width;
  const sourceH = frames[0].bitmap.height;
  const cropX = Math.max(0, bounds.left - CROP_PAD);
  const cropY = Math.max(0, bounds.top - CROP_PAD);
  const cropW = Math.min(sourceW, bounds.right + 1 + CROP_PAD) - cropX;
  const cropH = Math.min(sourceH, bounds.bottom + 1 + CROP_PAD) - cropY;
  const scale = Math.min(1, options.maxSize / Math.max(cropW, cropH));
  const width = Math.max(1, Math.round(cropW * scale));
  const height = Math.max(1, Math.round(cropH * scale));
  const margin = options.shadowSize > 0 ? Math.ceil(options.shadowSize * 1.5) : 0;

  const out = pooled("out", width + margin * 2, height + margin * 2);
  if (!out) return null;

  const { still, kept } = keptFrames(frames, frameDurations(frames, endTime));
  const encoded: WebpFrame[] = [];
  let firstFile: ArrayBuffer | null = null;
  for (const { frame, duration } of kept) {
    const { c2d, canvas } = out;
    c2d.clearRect(0, 0, canvas.width, canvas.height);
    c2d.imageSmoothingEnabled = true;
    c2d.imageSmoothingQuality = "high";
    c2d.shadowColor = options.shadowSize > 0 ? "rgba(0, 0, 0, 0.9)" : "transparent";
    c2d.shadowBlur = options.shadowSize;
    c2d.drawImage(frame.bitmap, cropX, cropY, cropW, cropH, margin, margin, width, height);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality: options.webpQuality });
    const file = await blob.arrayBuffer();
    firstFile ??= file;
    encoded.push({ data: new Uint8Array(file), duration });
  }
  frames.forEach((frame) => frame.bitmap.close());

  // A still animation is saved as a plain webp picture
  if (still) return firstFile;
  return muxAnimatedWebp(encoded, out.canvas.width, out.canvas.height)?.buffer ?? null;
}

function reply(message: ClipWorkerResponse) {
  if (message.webp) ctx.postMessage(message, [message.webp]);
  else ctx.postMessage(message);
}

ctx.onmessage = (event: MessageEvent<ClipWorkerRequest>) => {
  const message = event.data;
  switch (message.type) {
    case "begin":
      job?.frames.forEach((frame) => frame.bitmap.close());
      job = { options: message.options, frames: [], background: null, bounds: null, queue: Promise.resolve() };
      break;
    case "frame": {
      const current = job;
      if (!current) {
        message.bitmap.close();
        break;
      }
      current.queue = current.queue.then(() => keyFrame(current, message.bitmap, message.time));
      break;
    }
    case "end": {
      const current = job;
      job = null;
      if (!current) {
        reply({ type: "done", webp: null });
        break;
      }
      current.queue
        .then(() => finish(current, message.time))
        .then((webp) => reply({ type: "done", webp }))
        .catch(() => {
          current.frames.forEach((frame) => frame.bitmap.close());
          reply({ type: "done", webp: null });
        });
      break;
    }
  }
};
