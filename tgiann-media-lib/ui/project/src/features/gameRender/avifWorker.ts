// CEF has no AVIF encoder of its own (canvas.toDataURL("image/avif") gives a PNG), so still pictures are encoded here
// with libavif built to WASM. Single thread: the NUI page is not cross-origin isolated. The WASM loads with the first
// picture, never when the server saves WebP.
import factory from "@jsquash/avif/codec/enc/avif_enc.js";
import type { AVIFModule } from "@jsquash/avif/codec/enc/avif_enc";
import { defaultOptions } from "@jsquash/avif/meta.js";
import wasmUrl from "@jsquash/avif/codec/enc/avif_enc.wasm?url";

export type AvifWorkerRequest = { id: number; width: number; height: number; pixels: ArrayBuffer; quality: number; speed: number };
export type AvifWorkerResponse = { id: number; data: ArrayBuffer | null };

const ctx = self as unknown as Worker;
let encoder: Promise<AVIFModule> | null = null;

function loadEncoder() {
  encoder ??= fetch(wasmUrl)
    .then((response) => response.arrayBuffer())
    .then((bytes) => WebAssembly.compile(bytes))
    .then((wasm) =>
      factory({
        noInitialRun: true,
        instantiateWasm: (imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void) => {
          const instance = new WebAssembly.Instance(wasm, imports);
          done(instance);
          return instance.exports;
        },
      }),
    )
    .catch((err: unknown) => {
      encoder = null;
      throw err;
    });
  return encoder;
}

ctx.onmessage = async (event: MessageEvent<AvifWorkerRequest>) => {
  const { id, width, height, pixels, quality, speed } = event.data;
  try {
    const module = await loadEncoder();
    const out = module.encode(new Uint8Array(pixels), width, height, { ...defaultOptions, quality, speed });
    const data = out ? out.slice().buffer : null;
    ctx.postMessage({ id, data } satisfies AvifWorkerResponse, data ? [data] : []);
  } catch (err) {
    console.error("AVIF encoding failed:", err);
    ctx.postMessage({ id, data: null } satisfies AvifWorkerResponse);
  }
};
