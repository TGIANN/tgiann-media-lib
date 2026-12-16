import type { AvifWorkerRequest, AvifWorkerResponse } from "./avifWorker";

/** How a still picture is written (client/gameRender.lua stillEncoding) */
export interface StillEncoding {
  format: "webp" | "avif";
  /** 1-100 */
  avifQuality: number;
  /** 0-10, higher = faster and bigger */
  avifSpeed: number;
}

const WEBP_ONLY: StillEncoding = { format: "webp", avifQuality: 60, avifSpeed: 6 };

/** The `encoding` field of a gameRender message; WebP when it is missing or broken */
export function parseEncoding(value: unknown): StillEncoding {
  if (typeof value !== "object" || value === null) return WEBP_ONLY;
  const format = "format" in value && value.format === "avif" ? "avif" : "webp";
  const quality = "avifQuality" in value && typeof value.avifQuality === "number" ? value.avifQuality : WEBP_ONLY.avifQuality;
  const speed = "avifSpeed" in value && typeof value.avifSpeed === "number" ? value.avifSpeed : WEBP_ONLY.avifSpeed;
  return { format, avifQuality: Math.min(Math.max(quality, 1), 100), avifSpeed: Math.min(Math.max(Math.round(speed), 0), 10) };
}

/** One encode longer than this means the worker is stuck: it is dropped and started again for the next picture */
const ENCODE_DEADLINE_MS = 9000;
/** The WASM heap only grows (about 280 MB after a 1920x1080 picture): an idle worker is closed */
const IDLE_CLOSE_MS = 10000;

let worker: Worker | null = null;
let idleTimer = 0;
let nextId = 0;
const pending = new Map<number, (data: ArrayBuffer | null) => void>();

function settle(id: number, data: ArrayBuffer | null) {
  pending.get(id)?.(data);
  pending.delete(id);
  if (pending.size === 0) {
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(closeWorker, IDLE_CLOSE_MS);
  }
}

/** Ends the worker; every picture still waiting on it gets null */
function closeWorker() {
  worker?.terminate();
  worker = null;
  for (const id of [...pending.keys()]) settle(id, null);
}

function getWorker() {
  window.clearTimeout(idleTimer);
  if (!worker) {
    worker = new Worker(new URL("./avifWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<AvifWorkerResponse>) => settle(event.data.id, event.data.data);
    worker.onerror = (event) => {
      console.error("AVIF worker failed:", event.message);
      closeWorker();
    };
  }
  return worker;
}

function toDataUri(buffer: ArrayBuffer, type: string) {
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(new Blob([buffer], { type }));
  });
}

/** WebP of pixels read earlier */
function webpOf(image: ImageData, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/webp", quality);
}

/** AVIF of the canvas pixels, encoded in the worker. When the encoder fails (a PC too slow for the deadline, a broken
 * worker) the picture comes back as WebP, which every storage takes; the servers read the format from the data. */
function encodeAvif(canvas: HTMLCanvasElement, quality: number, speed: number, webpQuality: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  // Read now: pooled canvases are drawn again for the next picture while this one encodes. The worker gets a copy,
  // the pixels stay here for the WebP
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data.slice().buffer;
  const id = ++nextId;
  return new Promise<string | null>((resolve) => {
    const deadline = window.setTimeout(() => {
      if (pending.has(id)) closeWorker();
    }, ENCODE_DEADLINE_MS);
    pending.set(id, (data) => {
      window.clearTimeout(deadline);
      if (data) {
        resolve(toDataUri(data, "image/avif"));
        return;
      }
      console.warn("AVIF encode failed, the picture is made as WebP");
      resolve(webpOf(image, webpQuality));
    });
    const message: AvifWorkerRequest = { id, width: canvas.width, height: canvas.height, pixels, quality, speed };
    getWorker().postMessage(message, [pixels]);
  });
}

/** Data URI of a 2D canvas in the given format (AVIF falls back to WebP, see encodeAvif); `webpQuality` 0-1 applies to WebP only */
export function encodeCanvas(canvas: HTMLCanvasElement, encoding: StillEncoding, webpQuality: number): Promise<string | null> {
  if (encoding.format === "avif") return encodeAvif(canvas, encoding.avifQuality, encoding.avifSpeed, webpQuality);
  return Promise.resolve(canvas.toDataURL("image/webp", webpQuality));
}
