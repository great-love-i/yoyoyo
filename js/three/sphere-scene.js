import {
  AmbientLight,
  Color,
  DirectionalLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshPhongMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  UniformsUtils,
  WebGLRenderer,
} from "three";
import { createSpring, stepSpring } from "../utils/spring.js";
import { cleanRenderer, cleanScene, removeLights } from "./three-utils.js";
import { fragmentShader, vertexShader } from "./shaders.js";

const springConfig = {
  stiffness: 30,
  damping: 20,
  mass: 2,
};

export function createSphereScene(initial, reportError) {
  const {
    canvas,
    width: initialWidth,
    height: initialHeight,
    dpr: initialDpr,
    theme: initialTheme,
    reducedMotion: initialReducedMotion,
    motionEnabled: initialMotionEnabled,
    visible: initialVisible,
  } = initial;

  let destroyed = false;
  let reducedMotion = initialReducedMotion;
  let motionEnabled = initialMotionEnabled;
  let themeRef = initialTheme;
  let width = initialWidth;
  let height = initialHeight;
  let dpr = initialDpr;
  let isInViewport = initialVisible;
  let shaderTime = 0;
  let timer = null;
  let animateRunning = false;
  let lastTime;
  let lastRender = 0;

  const motionOff = () => reducedMotion || !motionEnabled;
  const rotationX = createSpring(springConfig);
  const rotationY = createSpring(springConfig);

  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = LinearSRGBColorSpace;

  const camera = new PerspectiveCamera(54, width / height, 0.1, 100);
  camera.position.z = 52;

  const scene = new Scene();

  const material = new MeshPhongMaterial();
  material.specular = new Color(0x88bbcc);
  material.shininess = 55;
  let uniforms = null;
  material.onBeforeCompile = (shader) => {
    uniforms = UniformsUtils.merge([
      shader.uniforms,
      {
        time: { type: "f", value: shaderTime },
        uLightTheme: { value: themeRef === "light" ? 1 : 0 },
      },
    ]);
    shader.uniforms = uniforms;
    shader.vertexShader = vertexShader;
    shader.fragmentShader = fragmentShader;
  };

  const segments = initialWidth < 700 ? 40 : 72;
  const geometry = new SphereGeometry(32, segments, segments);
  const sphere = new Mesh(geometry, material);
  sphere.position.z = 0;
  scene.add(sphere);

  let lights = [];

  function renderOnce() {
    if (destroyed) return;
    renderer.render(scene, camera);
  }

  function setupLights() {
    if (uniforms?.uLightTheme) {
      uniforms.uLightTheme.value = themeRef === "light" ? 1 : 0;
    }
    if (lights.length) removeLights(lights);
    const dirLight = new DirectionalLight(0xffffff, themeRef === "light" ? 2.4 : 2.6);
    const ambientLight = new AmbientLight(0xffffff, themeRef === "light" ? 1.5 : 0.55);
    dirLight.position.z = 200;
    dirLight.position.x = 100;
    dirLight.position.y = 100;
    lights = [dirLight, ambientLight];
    lights.forEach((light) => scene.add(light));
    if (motionOff()) renderOnce();
  }

  function applyResize() {
    if (destroyed || !width || !height) return;
    // The blob is soft and blurred; rendering phones at 0.75x keeps SwiftShader
    // and low-end GPUs responsive without a visible difference at CSS size.
    renderer.setPixelRatio(dpr * (width < 700 ? 0.75 : 1));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const aspect = width / height;
    if (aspect < 0.7) sphere.position.set(14, 10, 0);
    else if (aspect < 1.15) sphere.position.set(18, 14, 0);
    else sphere.position.set(22, 16, 0);
    if (motionOff()) renderOnce();
  }

  function syncAnimate() {
    if (destroyed) return;
    const shouldAnimate = !motionOff() && isInViewport;
    if (shouldAnimate) {
      if (animateRunning) return;
      animateRunning = true;
      lastTime = undefined;
      const animate = (now = performance.now()) => {
        if (destroyed || !animateRunning) return;
        timer = setTimeout(animate, 41);
        const dt = lastTime === undefined ? 1 / 60 : Math.min((now - lastTime) / 1000, 1 / 30);
        lastTime = now;
        shaderTime += dt * 0.05;
        if (uniforms) uniforms.time.value = shaderTime;
        sphere.rotation.z += dt * 0.06;
        sphere.rotation.x = stepSpring(rotationX, dt);
        sphere.rotation.y = stepSpring(rotationY, dt);
        // Decorative slow rotation: ~24fps halves GPU cost, visually identical.
        if (now - lastRender < 33) return;
        lastRender = now;
        renderOnce();
      };
      animate();
    } else {
      clearTimeout(timer);
      timer = null;
      animateRunning = false;
      renderOnce();
    }
  }

  const onContextLost = (event) => {
    event?.preventDefault?.();
    if (destroyed) return;
    reportError("WebGL context lost");
  };
  canvas.addEventListener?.("webglcontextlost", onContextLost);

  setupLights();
  applyResize();
  syncAnimate();

  return {
    resize({ width: nextWidth, height: nextHeight, dpr: nextDpr }) {
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      applyResize();
    },
    setTheme(theme) {
      themeRef = theme;
      setupLights();
    },
    setMotion(nextReducedMotion, nextMotionEnabled) {
      reducedMotion = nextReducedMotion;
      motionEnabled = nextMotionEnabled;
      setupLights();
      applyResize();
      syncAnimate();
    },
    setVisible(visible) {
      isInViewport = visible;
      applyResize();
      syncAnimate();
    },
    setPointer(x, y) {
      rotationX.target = y / 2;
      rotationY.target = x / 2;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(timer);
      animateRunning = false;
      canvas.removeEventListener?.("webglcontextlost", onContextLost);
      cleanScene(scene);
      cleanRenderer(renderer);
    },
  };
}
