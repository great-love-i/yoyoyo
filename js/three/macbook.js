import { h, on } from "../dom.js";
import { motionEnabledStore, reducedMotionStore } from "../store.js";
import { attachScene } from "./worker-client.js";

const styles = { wrap: "mac-wrap", canvas: "mac-canvas", fallback: "mac-fallback" };

export function createMacBook({ textureSrc, alt, decorative = true }) {
  let destroyed = false;
  let started = false;
  let cleanupScene = null;

  const canvasEl = h("canvas", {
    class: styles.canvas,
    ...(decorative ? { "aria-hidden": "true" } : { "aria-label": alt, role: "img" }),
  });
  const wrapEl = h("div", { class: styles.wrap }, canvasEl);

  const showFallback = () => {
    if (destroyed) return;
    cleanupScene?.();
    cleanupScene = null;
    wrapEl.replaceChildren(
      h("img", {
        class: styles.fallback,
        src: textureSrc,
        alt,
        width: "1280",
        height: "800",
        fetchpriority: "high",
        decoding: "async",
      }),
    );
  };

  const startObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        started = true;
        startObserver.disconnect();
        initScene();
      }
    },
    { rootMargin: "600px 0px" },
  );
  startObserver.observe(wrapEl);

  function initScene() {
    if (destroyed || started === false) return;

    const rectNow = () => {
      const bounds = wrapEl.getBoundingClientRect();
      return { top: bounds.top, bottom: bounds.bottom };
    };
    const sizeNow = () => ({
      width: wrapEl.clientWidth,
      height: wrapEl.clientHeight,
      dpr: Math.min(window.devicePixelRatio || 1, 1.5),
      rect: rectNow(),
      viewportHeight: window.innerHeight,
    });

    const initial = sizeNow();
    const session = attachScene(
      "mac",
      canvasEl,
      {
        textureSrc,
        width: initial.width,
        height: initial.height,
        dpr: initial.dpr,
        rect: initial.rect,
        viewportHeight: initial.viewportHeight,
        reducedMotion: reducedMotionStore.get() || !motionEnabledStore.get(),
      },
      {
        onError: () => showFallback(),
      },
    );
    if (!session) {
      showFallback();
      return;
    }

    let measureQueued = false;
    let measureFrame = null;
    const onScroll = () => {
      if (!measureQueued) {
        measureQueued = true;
        measureFrame = requestAnimationFrame(() => {
          measureFrame = null;
          measureQueued = false;
          if (destroyed) return;
          session.post("mac:scroll", {
            rect: rectNow(),
            viewportHeight: window.innerHeight,
          });
        });
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      const next = sizeNow();
      session.post("mac:resize", next);
    });
    resizeObserver.observe(wrapEl);
    const offScroll = on(window, "scroll", onScroll, { passive: true });

    const onMotionChange = () => {
      session.post("mac:motion", {
        reducedMotion: reducedMotionStore.get() || !motionEnabledStore.get(),
      });
    };
    const offReducedMotion = reducedMotionStore.subscribe(onMotionChange);
    const offMotionEnabled = motionEnabledStore.subscribe(onMotionChange);

    cleanupScene = () => {
      cancelAnimationFrame(measureFrame);
      resizeObserver.disconnect();
      offScroll();
      offReducedMotion();
      offMotionEnabled();
      session.destroy();
    };
  }

  return {
    el: wrapEl,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      startObserver.disconnect();
      cleanupScene?.();
      cleanupScene = null;
    },
  };
}
