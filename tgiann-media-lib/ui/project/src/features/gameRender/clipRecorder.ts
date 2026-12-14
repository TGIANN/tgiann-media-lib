import type { ClipWorkerRequest, ClipWorkerResponse } from "./clipWorker";
import type { CaptureArea } from "./screenshotProcessor";

export interface ClipOptions {
  /** ms */
  duration: number;
  fps: number;
  /** Longest side of the clip in pixels */
  maxSize: number;
  /** 0-1 */
  webpQuality: number;
  shadowSize: number;
  /** Clay look colour (0-255 rgb), null keeps the real colours */
  tint: [number, number, number] | null;
  area?: CaptureArea;
}

/** Captured frames wait in GPU memory until the clip ends: cap the height of one frame and the pixels of the whole clip */
const MAX_FRAME_HEIGHT = 720;
const MAX_CLIP_PIXELS = 80_000_000;
const MIN_FPS = 5;
const MAX_FPS = 30;

let worker: Worker | null = null;

function getWorker() {
  worker ??= new Worker(new URL("./clipWorker.ts", import.meta.url), { type: "module" });
  return worker;
}

function post(target: Worker, message: ClipWorkerRequest, transfer: Transferable[] = []) {
  target.postMessage(message, transfer);
}

/** Pictured part of the frame in canvas pixels, the whole frame without an area */
function areaRect(canvas: HTMLCanvasElement, area?: CaptureArea) {
  if (!area) return { sx: 0, sy: 0, sw: canvas.width, sh: canvas.height };
  const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
  const sx = Math.floor(clamp01(area.x) * canvas.width);
  const sy = Math.floor(clamp01(area.y) * canvas.height);
  const sw = Math.max(1, Math.ceil(clamp01(area.x + area.width) * canvas.width) - sx);
  const sh = Math.max(1, Math.ceil(clamp01(area.y + area.height) * canvas.height) - sy);
  return { sx, sy, sw, sh };
}

function toDataUri(buffer: ArrayBuffer) {
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(new Blob([buffer], { type: "image/webp" }));
  });
}

/** Records `duration` ms of the game view and returns the keyed, cropped animated webp as a data URI */
export async function recordClip(canvas: HTMLCanvasElement, options: ClipOptions): Promise<string | null> {
  const target = getWorker();
  const fps = Math.min(Math.max(options.fps, MIN_FPS), MAX_FPS);
  const interval = 1000 / fps;
  const frameCount = Math.ceil(options.duration / interval);
  const { sx, sy, sw, sh } = areaRect(canvas, options.area);
  const scale = Math.min(1, MAX_FRAME_HEIGHT / sh, Math.sqrt(MAX_CLIP_PIXELS / (frameCount * sw * sh)));
  const resizeWidth = Math.max(1, Math.round(sw * scale));
  const resizeHeight = Math.max(1, Math.round(sh * scale));

  const result = new Promise<ArrayBuffer | null>((resolve) => {
    target.onmessage = (event: MessageEvent<ClipWorkerResponse>) => resolve(event.data.webp);
    target.onerror = () => resolve(null);
  });

  post(target, {
    type: "begin",
    options: { maxSize: options.maxSize, webpQuality: options.webpQuality, shadowSize: options.shadowSize, tint: options.tint },
  });

  // A canvas source is copied when createImageBitmap is called, so the frame is the one on screen at `time`
  const pending: Promise<void>[] = [];
  const start = performance.now();
  await new Promise<void>((resolve) => {
    let next = start;
    const tick = () => {
      const now = performance.now();
      if (now - start >= options.duration) return resolve();
      if (now >= next) {
        while (next <= now) next += interval;
        const time = now - start;
        pending.push(
          createImageBitmap(canvas, sx, sy, sw, sh, { resizeWidth, resizeHeight, resizeQuality: "medium" })
            .then((bitmap) => post(target, { type: "frame", bitmap, time }, [bitmap]))
            .catch(() => {}),
        );
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
  await Promise.all(pending);
  post(target, { type: "end", time: options.duration });

  const webp = await result;
  return webp ? toDataUri(webp) : null;
}
