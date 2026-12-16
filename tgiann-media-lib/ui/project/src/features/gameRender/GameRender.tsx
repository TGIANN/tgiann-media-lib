import { useEffect, useRef, useState } from "react";
import { fetchNui } from "@/lib/nui";
import { useNuiMessage } from "@/hooks/useNuiMessage";
import { captureAndProcessScreenshot, measureSubject, type ProcessOptions } from "./screenshotProcessor";
import { recordClip } from "./clipRecorder";
import { encodeCanvas, parseEncoding, type StillEncoding } from "./stillEncoder";

const vertexShaderSrc = `
  attribute vec2 a_position;
  attribute vec2 a_texcoord;
  uniform mat3 u_matrix;
  varying vec2 textureCoordinate;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    textureCoordinate = a_texcoord;
  }
`;

const fragmentShaderSrc = `
varying highp vec2 textureCoordinate;
uniform sampler2D external_texture;
void main()
{
  gl_FragColor = texture2D(external_texture, textureCoordinate);
}
`;

type GameRenderMessage = {
  action?: string;
  quality?: number;
  maxWidth?: number;
  maxBytes?: number;
  duration?: number;
  fps?: number;
  maxSize?: number;
  shadowSize?: number;
  tint?: unknown;
  encoding?: unknown;
  /** Lua's id of the shot, sent back so a late answer never fills a newer request */
  requestId?: number;
  /** How long Lua waits for the answer (ms): no new encode attempt starts after it gave up */
  timeoutMs?: number;
} & Partial<Omit<ProcessOptions, "encoding">>;

const channel = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(value, 0), 255) : null);

/** `{ r, g, b }` from Lua, null when absent or broken */
function toTint(value: unknown): [number, number, number] | null {
  if (typeof value !== "object" || value === null) return null;
  const r = "r" in value ? channel(value.r) : null;
  const g = "g" in value ? channel(value.g) : null;
  const b = "b" in value ? channel(value.b) : null;
  return r === null || g === null || b === null ? null : [r, g, b];
}

const MIN_QUALITY = 0.6;
const QUALITY_STEP = 0.08;
const SHRINK_STEP = 0.85;
/** AVIF takes seconds per full screen encode: a picture over the limit is made smaller by the size it came out at */
const AVIF_ATTEMPTS = 3;

/** Decoded size of a base64 data URI */
const dataUriBytes = (uri: string) => Math.floor(((uri.length - uri.indexOf(",") - 1) * 3) / 4);

/** WebP qualities tried in turn to fit the size limit: the asked one first, then lower down to MIN_QUALITY */
function webpSteps(webpQuality: number) {
  const steps = [webpQuality];
  for (let q = webpQuality - QUALITY_STEP; q >= MIN_QUALITY - 0.001; q -= QUALITY_STEP) steps.push(q);
  return steps;
}

/** The source drawn at `width` */
function scaledCopy(source: HTMLCanvasElement, width: number) {
  const work = document.createElement("canvas");
  work.width = Math.max(1, Math.round(width));
  work.height = Math.max(1, Math.round((source.height * width) / source.width));
  const ctx = work.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, work.width, work.height);
  return work;
}

/** Picture of the canvas under maxBytes, null when nothing fits or a newer request replaced this one (isCurrent).
 * WebP: the quality drops first, then the width shrinks. AVIF keeps its quality and shrinks by the size it came out at. */
async function encodeUnder(source: HTMLCanvasElement, maxWidth: number, quality: number, maxBytes: number, encoding: StillEncoding, isCurrent: () => boolean): Promise<string | null> {
  let width = maxWidth > 0 ? Math.min(maxWidth, source.width) : source.width;
  if (encoding.format === "avif") {
    let gaveWebp = false;
    for (let attempt = 0; attempt < AVIF_ATTEMPTS && isCurrent(); attempt++) {
      const work = scaledCopy(source, width);
      const uri = work && (await encodeCanvas(work, encoding, quality));
      if (!uri) return null;
      const bytes = dataUriBytes(uri);
      if (maxBytes <= 0 || bytes <= maxBytes) return uri;
      // the AVIF encoder failed and gave WebP (stillEncoder): the WebP steps below make it fit, without waiting on
      // the encoder again
      gaveWebp = uri.startsWith("data:image/webp");
      if (gaveWebp) break;
      width *= Math.min(SHRINK_STEP, Math.sqrt(maxBytes / bytes) * 0.95);
    }
    if (!gaveWebp) return null;
    encoding = { ...encoding, format: "webp" };
  }
  for (let attempt = 0; attempt < 4 && isCurrent(); attempt++) {
    const work = scaledCopy(source, width);
    if (!work) return null;
    for (const step of webpSteps(quality)) {
      const uri = await encodeCanvas(work, encoding, step);
      if (!uri) return null;
      if (maxBytes <= 0 || dataUriBytes(uri) <= maxBytes) return uri;
    }
    width *= SHRINK_STEP;
  }
  return null;
}

function makeShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  const infoLog = gl.getShaderInfoLog(shader);
  if (infoLog) console.error(infoLog);
  return shader;
}

function createTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 255, 255]));
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  // CitizenFX handshake (same as tgiann-motel): this exact CLAMP_TO_EDGE -> MIRRORED_REPEAT -> REPEAT -> CLAMP_TO_EDGE sequence on
  // WRAP_T swaps the texture for the live game frame. Do not collapse it; a missing step keeps the blue 1x1 placeholder
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

interface GameView {
  remove: () => void;
}

/** Streams the game frame (CitizenFX external_texture) into the canvas every animation frame */
function createGameView(canvas: HTMLCanvasElement): GameView | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    desynchronized: true,
    preserveDrawingBuffer: true,
    failIfMajorPerformanceCaveat: false,
  });
  if (!gl) return null;

  const tex = createTexture(gl);
  const vertexShader = makeShader(gl, gl.VERTEX_SHADER, vertexShaderSrc);
  const fragmentShader = makeShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSrc);
  const program = gl.createProgram();
  if (!program || !vertexShader || !fragmentShader) return null;
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.useProgram(program);

  const vloc = gl.getAttribLocation(program, "a_position");
  const tloc = gl.getAttribLocation(program, "a_texcoord");

  const vertexBuff = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const texBuff = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(gl.getUniformLocation(program, "external_texture"), 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
  gl.vertexAttribPointer(vloc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vloc);
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
  gl.vertexAttribPointer(tloc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(tloc);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

  let frame = 0;
  const render = () => {
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    frame = requestAnimationFrame(render);
  };
  render();

  return {
    remove: () => {
      cancelAnimationFrame(frame);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

const nextFrames = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

/** Invisible game view canvas for admin photos; driven by the `gameRender {action, ...}` message */
export function GameRender() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);
  // Newest full frame request: an older one still encoding stops at its next step
  const latestRaw = useRef(0);

  const captureProcessed = async (data: GameRenderMessage) => {
    const canvas = canvasRef.current;
    const fileName = String(data.fileName ?? "");
    const requestId = data.requestId;
    if (!canvas) {
      fetchNui("screenshotProcessed", { data: null, fileName, reason: "failed", requestId }).catch(() => {});
      return;
    }
    await nextFrames();
    const result = await captureAndProcessScreenshot(
      {
        fileName,
        imageSize: Number(data.imageSize) || 256,
        webpQuality: Number(data.webpQuality) || 0.9,
        outlineSize: Number(data.outlineSize) || 0,
        area: data.area && typeof data.area === "object" ? (data.area as ProcessOptions["area"]) : undefined,
        encoding: parseEncoding(data.encoding),
      },
      canvas
    );
    fetchNui("screenshotProcessed", { ...result, requestId }).catch(() => {});
  };

  const measure = async (data: GameRenderMessage) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      fetchNui("subjectMeasured", { bounds: null }).catch(() => {});
      return;
    }
    await nextFrames();
    fetchNui("subjectMeasured", { bounds: measureSubject(canvas, data.area) }).catch(() => {});
  };

  const captureClip = async (data: GameRenderMessage) => {
    const canvas = canvasRef.current;
    const fileName = String(data.fileName ?? "");
    const duration = Number(data.duration) || 0;
    if (!canvas || duration <= 0) {
      fetchNui("clipProcessed", { data: null, fileName }).catch(() => {});
      return;
    }
    const clip = await recordClip(canvas, {
      duration,
      fps: Number(data.fps) || 12,
      maxSize: Number(data.maxSize) || 256,
      webpQuality: Number(data.webpQuality) || 0.6,
      shadowSize: Number(data.shadowSize) || 0,
      tint: toTint(data.tint),
      area: data.area && typeof data.area === "object" ? (data.area as ProcessOptions["area"]) : undefined,
    });
    fetchNui("clipProcessed", { data: clip, fileName }).catch(() => {});
  };

  const captureRaw = async (data: GameRenderMessage) => {
    const requestId = typeof data.requestId === "number" ? data.requestId : 0;
    latestRaw.current = requestId;
    const canvas = canvasRef.current;
    if (!canvas) {
      fetchNui("rawScreenshotCaptured", { data: null, requestId }).catch(() => {});
      return;
    }
    await nextFrames();
    // Freeze the frame first: the live canvas keeps drawing while the encoder retries. Lua gives the game back its
    // HUD and hidden people as soon as the frame is held, not after the encode
    const frame = document.createElement("canvas");
    frame.width = canvas.width;
    frame.height = canvas.height;
    frame.getContext("2d")?.drawImage(canvas, 0, 0);
    fetchNui("rawFrameFrozen", { requestId }).catch(() => {});
    const maxWidth = typeof data.maxWidth === "number" ? data.maxWidth : 0;
    const maxBytes = typeof data.maxBytes === "number" ? data.maxBytes : 0;
    const giveUpAt = performance.now() + (typeof data.timeoutMs === "number" ? data.timeoutMs : Infinity);
    const isCurrent = () => latestRaw.current === requestId && performance.now() < giveUpAt;
    const uri = await encodeUnder(frame, maxWidth, data.quality ?? 0.85, maxBytes, parseEncoding(data.encoding), isCurrent);
    fetchNui("rawScreenshotCaptured", { data: uri, requestId }).catch(() => {});
  };

  useNuiMessage<GameRenderMessage>("gameRender", (data) => {
    switch (data?.action) {
      case "startGameRender":
        setActive(true);
        break;
      case "stopGameRender":
        setActive(false);
        break;
      case "captureAndProcessScreenshot":
        captureProcessed(data);
        break;
      case "captureRawScreenshot":
        captureRaw(data);
        break;
      case "measureSubject":
        measure(data);
        break;
      case "captureProcessedClip":
        captureClip(data);
        break;
    }
  });

  useEffect(() => {
    if (!active || !canvasRef.current) return;
    const view = createGameView(canvasRef.current);
    return () => view?.remove();
  }, [active]);

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 opacity-0">
      <canvas ref={canvasRef} width={window.innerWidth} height={window.innerHeight} />
    </div>
  );
}
