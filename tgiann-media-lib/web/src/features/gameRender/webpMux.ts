/** Animated WebP container (RIFF > VP8X > ANIM > ANMF...) around still WebP frames that share one canvas size */

export interface WebpFrame {
  /** Still WebP file, as the canvas encoder writes it */
  data: Uint8Array;
  /** ms */
  duration: number;
}

const VP8X_ALPHA = 0x10;
const VP8X_ANIMATION = 0x02;
/** ANMF flags: the frame replaces the canvas instead of blending over the previous one */
const ANMF_NO_BLEND = 0x02;
/** Image data chunks of a still frame; VP8X, ICCP and metadata are dropped */
const FRAME_CHUNKS = new Set(["ALPH", "VP8 ", "VP8L"]);

const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

const u24 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff];

const u32 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff];

const readId = (bytes: Uint8Array, offset: number) => String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);

const readU32 = (bytes: Uint8Array, offset: number) =>
  (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;

/** Chunk = id + little endian size + payload, padded to an even length */
function chunk(id: string, payload: Uint8Array[]): Uint8Array[] {
  const size = payload.reduce((sum, part) => sum + part.length, 0);
  const parts = [ascii(id), Uint8Array.from(u32(size)), ...payload];
  if (size % 2 === 1) parts.push(new Uint8Array(1));
  return parts;
}

/** Image data chunks of a still WebP, each re-wrapped with its padding; empty when the file is not a WebP */
function frameChunks(file: Uint8Array): Uint8Array[] {
  if (file.length < 20 || readId(file, 0) !== "RIFF" || readId(file, 8) !== "WEBP") return [];
  const parts: Uint8Array[] = [];
  let offset = 12;
  while (offset + 8 <= file.length) {
    const id = readId(file, offset);
    const size = readU32(file, offset + 4);
    const start = offset + 8;
    if (start + size > file.length) break;
    if (FRAME_CHUNKS.has(id)) parts.push(...chunk(id, [file.subarray(start, start + size)]));
    offset = start + size + (size % 2);
  }
  return parts;
}

/** Looping animated WebP; frames that are not WebP are skipped, null when none is left */
export function muxAnimatedWebp(frames: WebpFrame[], width: number, height: number): Uint8Array<ArrayBuffer> | null {
  const body: Uint8Array[] = [
    ...chunk("VP8X", [Uint8Array.from([VP8X_ALPHA | VP8X_ANIMATION, 0, 0, 0, ...u24(width - 1), ...u24(height - 1)])]),
    // Transparent background colour, loop forever
    ...chunk("ANIM", [new Uint8Array(6)]),
  ];

  let frameCount = 0;
  for (const frame of frames) {
    const image = frameChunks(frame.data);
    if (image.length === 0) continue;
    const header = Uint8Array.from([...u24(0), ...u24(0), ...u24(width - 1), ...u24(height - 1), ...u24(Math.round(frame.duration)), ANMF_NO_BLEND]);
    body.push(...chunk("ANMF", [header, ...image]));
    frameCount++;
  }
  if (frameCount === 0) return null;

  const bodySize = body.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(12 + bodySize);
  out.set(ascii("RIFF"), 0);
  out.set(u32(4 + bodySize), 4);
  out.set(ascii("WEBP"), 8);
  let offset = 12;
  for (const part of body) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
