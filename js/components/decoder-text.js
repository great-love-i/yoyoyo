import { h } from "../dom.js";
import { motionEnabledStore, reducedMotionStore } from "../store.js";
import { delay } from "../utils/delay.js";
import { createSpring, springAtRest, stepSpring } from "../utils/spring.js";
import { classes } from "../utils/style.js";
import { createVisuallyHidden } from "./visually-hidden.js";

const styles = {
  text: "dec-text",
  glyph: "dec-glyph",
  value: "dec-value",
  content: "dec-content",
};

// prettier-ignore
const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&$@".split("");

const CharType = {
  Glyph: "glyph",
  Value: "value",
};

function shuffle(content, output, position) {
  return content.map((value, index) => {
    if (index < position) {
      return { type: CharType.Value, value };
    }

    if (position % 1 < 0.5) {
      const rand = Math.floor(Math.random() * glyphs.length);
      return { type: CharType.Glyph, value: glyphs[rand] };
    }

    return { type: CharType.Glyph, value: output[index].value };
  });
}

export function createDecoderText({
  text,
  start = true,
  delay: startDelay = 0,
  className = undefined,
  attrs = undefined,
} = {}) {
  const decoderSpring = createSpring({ stiffness: 14, damping: 7 });
  // Paint the real text first: the heading is the LCP element and must never
  // be blank while the decoder waits for its start delay.
  let output = text.split("").map((value) => ({ type: CharType.Value, value }));
  let currentStart = start;
  let cancelled = false;
  let destroyed = false;
  let runGeneration = 0;
  let animationFrame;

  const contentEl = h("span", { "aria-hidden": "true", class: styles.content });
  // Original styles.label is undefined (no .label in decoder-text.module.css).
  const label = createVisuallyHidden({ children: text });
  const el = h(
    "span",
    { class: classes(styles.text, className), ...attrs },
    label.el,
    contentEl,
  );

  let charEls = [];

  function renderOutput() {
    if (!charEls.length) {
      charEls = output.map(() => h("span", { class: styles.value }));
      contentEl.replaceChildren(...charEls);
    }
    for (let index = 0; index < output.length; index++) {
      const item = output[index];
      const span = charEls[index];
      if (span.textContent !== item.value) span.textContent = item.value;
      const nextClass = styles[item.type];
      if (span.className !== nextClass) span.className = nextClass;
    }
  }

  // Port of the React effect body; re-runs when start/reduced-motion changes.
  function run() {
    if (destroyed) return;
    cancelled = false;
    cancelAnimationFrame(animationFrame);
    const generation = ++runGeneration;
    const reduceMotion = reducedMotionStore.get() || !motionEnabledStore.get();
    const content = text.split("");

    let lastTime;

    const step = (now) => {
      if (cancelled || generation !== runGeneration) return;
      const dt = Math.min((now - (lastTime ?? now)) / 1000, 1 / 30);
      lastTime = now;

      output = shuffle(content, output, stepSpring(decoderSpring, dt));
      renderOutput();

      if (!springAtRest(decoderSpring)) {
        animationFrame = requestAnimationFrame(step);
      }
    };

    const startSpring = async () => {
      await delay(startDelay);
      if (
        cancelled ||
        generation !== runGeneration ||
        !currentStart ||
        reducedMotionStore.get() ||
        !motionEnabledStore.get()
      )
        return;
      decoderSpring.target = content.length;
      animationFrame = requestAnimationFrame(step);
    };

    if (currentStart && !reduceMotion) {
      startSpring();
    }

    if (reduceMotion) {
      output = content.map((value, index) => ({
        type: CharType.Value,
        value: content[index],
      }));
      renderOutput();
    }
  }

  renderOutput();
  run();
  const offMotion = reducedMotionStore.subscribe(run);
  const offMotionEnabled = motionEnabledStore.subscribe(run);

  return {
    el,
    destroy() {
      destroyed = true;
      cancelled = true;
      runGeneration++;
      cancelAnimationFrame(animationFrame);
      offMotion();
      offMotionEnabled();
      label.destroy();
    },
    setStart(next) {
      if (destroyed || currentStart === next) return;
      currentStart = next;
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      run();
    },
  };
}
