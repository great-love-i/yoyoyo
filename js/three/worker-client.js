import { siteUrl } from "../config.js";

let worker = null;
let failed = false;
let nextId = 0;
const handlers = new Map();

function ensureWorker() {
  if (worker) return worker;
  if (failed || typeof Worker === "undefined") return null;
  try {
    worker = new Worker(siteUrl("dist/js/hero-worker.js"), { type: "module" });
  } catch {
    failed = true;
    return null;
  }
  worker.addEventListener("message", (event) => {
    const message = event.data || {};
    const handler = handlers.get(message.id);
    if (!handler) return;
    if (message.type === "ready") handler.onReady?.();
    else if (message.type === "error") handler.onError?.(message.message);
  });
  worker.addEventListener("error", () => {
    failed = true;
    const active = [...handlers.values()];
    handlers.clear();
    worker?.terminate();
    worker = null;
    for (const handler of active) handler.onError?.("Hero worker failed");
  });
  return worker;
}

export function canvasCanRunOffscreen(canvas) {
  return (
    typeof OffscreenCanvas !== "undefined" &&
    typeof canvas.transferControlToOffscreen === "function"
  );
}

export function attachScene(kind, canvas, params, callbacks) {
  if (!canvasCanRunOffscreen(canvas)) return null;
  const activeWorker = ensureWorker();
  if (!activeWorker) return null;

  let offscreen;
  try {
    offscreen = canvas.transferControlToOffscreen();
  } catch {
    return null;
  }

  const id = ++nextId;
  handlers.set(id, callbacks);

  try {
    activeWorker.postMessage(
      { type: `${kind}:init`, id, canvas: offscreen, ...params },
      [offscreen],
    );
  } catch {
    handlers.delete(id);
    return null;
  }

  return {
    post(type, data) {
      if (!handlers.has(id)) return;
      try {
        activeWorker.postMessage({ type, id, ...data });
      } catch {}
    },
    destroy() {
      if (!handlers.delete(id)) return;
      try {
        activeWorker.postMessage({ type: "destroy", id });
      } catch {}
    },
  };
}
