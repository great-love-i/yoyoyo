import { h } from "../dom.js";
import { createTransition } from "../components/transition.js";
import {
  motionEnabledStore,
  observeInViewport,
  reducedMotionStore,
  themeStore,
  windowSizeStore,
} from "../store.js";
import { throttle } from "../utils/throttle.js";
import { attachScene } from "./worker-client.js";

const styles = { canvas: "sph-canvas", fallback: "sph-fallback" };

export function createDisplacementSphere(props = undefined) {
  let destroyed = false;
  let failed = false;
  let session = null;
  let fallbackEl = null;
  let mouseAttached = false;

  const canvasEl = h("canvas", { "aria-hidden": "true", class: styles.canvas, ...props });

  const motionOff = () => reducedMotionStore.get() || !motionEnabledStore.get();
  let isInViewport = false;

  function showFallback() {
    if (destroyed || failed) return;
    failed = true;
    session?.destroy();
    session = null;
    syncMouseListener();
    fallbackEl = h("div", { "aria-hidden": "true", class: styles.fallback });
    if (canvasEl.isConnected) canvasEl.replaceWith(fallbackEl);
  }

  function currentSize() {
    const parent = canvasEl.parentElement;
    const width = parent?.clientWidth || document.documentElement.clientWidth;
    const height = parent?.clientHeight || window.innerHeight;
    return { width, height };
  }

  const onPointerMove = throttle((event) => {
    session?.post("sphere:pointer", {
      x: event.clientX / window.innerWidth,
      y: event.clientY / window.innerHeight,
    });
  }, 100);

  function syncMouseListener() {
    const shouldAttach =
      !failed && !destroyed && !motionOff() && isInViewport && session !== null;
    if (shouldAttach && !mouseAttached) {
      window.addEventListener("mousemove", onPointerMove);
      mouseAttached = true;
    } else if (!shouldAttach && mouseAttached) {
      window.removeEventListener("mousemove", onPointerMove);
      mouseAttached = false;
    }
  }

  function init() {
    const { width, height } = currentSize();
    session = attachScene(
      "sphere",
      canvasEl,
      {
        width,
        height,
        dpr: Math.min(window.devicePixelRatio || 1, 1),
        theme: themeStore.get(),
        reducedMotion: reducedMotionStore.get(),
        motionEnabled: motionEnabledStore.get(),
        visible: false,
      },
      {
        onError: () => showFallback(),
      },
    );
    if (!session) showFallback();
  }

  init();

  if (failed) {
    return {
      el: fallbackEl,
      destroy() {
        destroyed = true;
      },
    };
  }

  const offViewport = observeInViewport(canvasEl, (next) => {
    isInViewport = next;
    session?.post("sphere:visible", { visible: next });
    syncMouseListener();
  });

  const offTheme = themeStore.subscribe((theme) => {
    session?.post("sphere:theme", { theme });
  });
  const onMotionChange = () => {
    session?.post("sphere:motion", {
      reducedMotion: reducedMotionStore.get(),
      motionEnabled: motionEnabledStore.get(),
    });
    syncMouseListener();
  };
  const offReducedMotion = reducedMotionStore.subscribe(onMotionChange);
  const offMotionEnabled = motionEnabledStore.subscribe(onMotionChange);
  const offWindowSize = windowSizeStore.subscribe(() => {
    const { width, height } = currentSize();
    session?.post("sphere:resize", {
      width,
      height,
      dpr: Math.min(window.devicePixelRatio || 1, 1),
    });
  });

  const transition = createTransition({
    in: true,
    timeout: 1200,
    render: () => {
      canvasEl.dataset.visible = "false";
      return canvasEl;
    },
    update: ({ visible }) => {
      canvasEl.dataset.visible = `${visible}`;
    },
  });

  return {
    el: canvasEl,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (mouseAttached) window.removeEventListener("mousemove", onPointerMove);
      offViewport();
      offTheme();
      offReducedMotion();
      offMotionEnabled();
      offWindowSize();
      session?.destroy();
      session = null;
      transition.destroy();
    },
  };
}
