import { createSphereScene } from "./sphere-scene.js";
import { createMacBookScene } from "./macbook-scene.js";

const scenes = new Map();

function fail(id, message) {
  const scene = scenes.get(id);
  if (scene) {
    scenes.delete(id);
    try {
      scene.destroy();
    } catch {}
  }
  self.postMessage({ type: "error", id, message });
}

self.addEventListener("message", (event) => {
  const message = event.data;
  if (!message || typeof message.type !== "string") return;
  const { id } = message;

  if (message.type === "destroy") {
    const scene = scenes.get(id);
    if (scene) {
      scenes.delete(id);
      scene.destroy();
    }
    return;
  }

  const separator = message.type.indexOf(":");
  const kind = message.type.slice(0, separator);
  const action = message.type.slice(separator + 1);
  const reportError = (error) => fail(id, String(error?.message || error || "Scene failed"));

  if (action === "init") {
    try {
      const scene =
        kind === "sphere"
          ? createSphereScene(message, reportError)
          : createMacBookScene(message, reportError);
      scenes.set(id, scene);
      self.postMessage({ type: "ready", id });
    } catch (error) {
      reportError(error);
    }
    return;
  }

  const scene = scenes.get(id);
  if (!scene) return;

  try {
    if (kind === "sphere") {
      if (action === "resize") scene.resize(message);
      else if (action === "theme") scene.setTheme(message.theme);
      else if (action === "motion") scene.setMotion(message.reducedMotion, message.motionEnabled);
      else if (action === "visible") scene.setVisible(message.visible);
      else if (action === "pointer") scene.setPointer(message.x, message.y);
    } else {
      if (action === "resize") scene.resize(message);
      else if (action === "scroll") scene.scroll(message);
      else if (action === "motion") scene.setMotion(message.reducedMotion, message.motionEnabled);
    }
  } catch (error) {
    reportError(error);
  }
});
