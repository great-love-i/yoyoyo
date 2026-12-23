import {
  ACESFilmicToneMapping,
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  Color,
  CubeTexture,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

const CLOSED_ANGLE = 1.55;
const OPEN_ANGLE = -0.32;
const START_YAW = -1.05;
const FRONT_YAW = -0.38;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smoothstep = (value) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};
const BASE_W = 3.2;
const BASE_D = 2.2;
const BASE_T = 0.12;
const LID_W = 3.2;
const LID_H = 2.14;
const LID_T = 0.04;

function makeCanvas(width, height) {
  return new OffscreenCanvas(width, height);
}

function makeSlab(width, height, thickness, cornerRadius) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new Shape();
  shape.moveTo(x + cornerRadius, y);
  shape.lineTo(x + width - cornerRadius, y);
  shape.absarc(x + width - cornerRadius, y + cornerRadius, cornerRadius, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - cornerRadius);
  shape.absarc(
    x + width - cornerRadius,
    y + height - cornerRadius,
    cornerRadius,
    0,
    Math.PI / 2,
    false,
  );
  shape.lineTo(x + cornerRadius, y + height);
  shape.absarc(
    x + cornerRadius,
    y + height - cornerRadius,
    cornerRadius,
    Math.PI / 2,
    Math.PI,
    false,
  );
  shape.lineTo(x, y + cornerRadius);
  shape.absarc(x + cornerRadius, y + cornerRadius, cornerRadius, Math.PI, Math.PI * 1.5, false);

  const bevel = Math.min(0.015, thickness * 0.3);
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geometry.center();
  return geometry;
}

function makeDeckTexture() {
  const canvas = makeCanvas(1024, 660);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#17171a";
  ctx.beginPath();
  ctx.roundRect(64, 36, 896, 310, 24);
  ctx.fill();

  ctx.fillStyle = "#33333a";
  const wellX = 88;
  const wellW = 848;
  function keyRow(y, height, segments) {
    const gap = 8;
    const totalUnits = segments.reduce((sum, s) => sum + s, 0);
    const unitW = (wellW - gap * (segments.length - 1)) / totalUnits;
    let x = wellX;
    for (const units of segments) {
      const w = unitW * units + gap * (units - 1);
      ctx.beginPath();
      ctx.roundRect(x, y, w, height, 7);
      ctx.fill();
      x += w + gap;
    }
  }
  const std = (n) => Array(n).fill(1);
  keyRow(52, 30, std(13));
  keyRow(94, 42, std(14));
  keyRow(146, 42, [1.6, ...std(12), 1.4]);
  keyRow(198, 42, [1.9, ...std(11), 2.2]);
  keyRow(250, 42, [2.3, ...std(10), 2.7]);
  keyRow(302, 38, [1.4, 1.4, 1.4, 5.2, 1.4, 1.1, 1.1, 1]);

  ctx.fillStyle = "#a3a3ab";
  ctx.beginPath();
  ctx.roundRect(322, 392, 380, 224, 20);
  ctx.fill();
  ctx.strokeStyle = "#8e8e96";
  ctx.lineWidth = 3;
  ctx.stroke();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const APPLE_LOGO_PATH =
  "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";

function makeLogoTexture() {
  const canvas = makeCanvas(512, 512);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.translate(76, 76);
  ctx.scale(15, 15);
  ctx.fill(new Path2D(APPLE_LOGO_PATH));

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function roundedScreenTexture(image) {
  const canvas = makeCanvas(1280, 800);
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 38);
  ctx.clip();
  ctx.drawImage(image, 110, 80, 980, 610, 0, 0, canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createMacBookScene(initial, reportError) {
  let cancelled = false;
  let destroyed = false;
  let reduceMotion = Boolean(initial.reducedMotion);
  let width = initial.width;
  let height = initial.height;
  let dpr = initial.dpr;
  let rect = initial.rect;
  let viewportHeight = initial.viewportHeight;
  let resizeDirty = true;
  let scrollDirty = true;
  let textureDirty = true;
  let tickQueued = false;
  let rafId;

  const scheduleFrame = (fn) => setTimeout(() => fn(performance.now()), 33);
  const cancelFrame = (id) => clearTimeout(id);

  const canvas = initial.canvas;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    throw new Error("WebGL unavailable");
  }

  const onContextLost = (event) => {
    event?.preventDefault?.();
    if (cancelled) return;
    reportError("WebGL context lost");
  };
  canvas.addEventListener?.("webglcontextlost", onContextLost);

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, width / height || 4 / 3, 0.1, 100);
  camera.position.set(0.35, 1.9, 6);
  camera.lookAt(0, 0.75, 0);

  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;

  const aluminum = new MeshStandardMaterial({
    color: new Color("#909098"),
    metalness: 0.88,
    roughness: 0.4,
    envMapIntensity: 0.7,
  });
  const darkMetal = new MeshStandardMaterial({
    color: new Color("#3a3a3c"),
    metalness: 0.7,
    roughness: 0.45,
  });
  const blackGlass = new MeshStandardMaterial({
    color: new Color("#0b0b0d"),
    metalness: 0.4,
    roughness: 0.25,
  });

  const macbook = new Group();
  macbook.rotation.y = reduceMotion ? FRONT_YAW : START_YAW;
  scene.add(macbook);

  const base = new Mesh(makeSlab(BASE_W, BASE_D, BASE_T, 0.17), aluminum);
  base.rotation.x = -Math.PI / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  macbook.add(base);

  const deck = new Mesh(
    new PlaneGeometry(2.98, 1.92),
    new MeshStandardMaterial({
      map: makeDeckTexture(),
      transparent: true,
      roughness: 0.6,
      metalness: 0.2,
    }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = BASE_T / 2 + 0.002;
  macbook.add(deck);

  const hinge = new Mesh(new CylinderGeometry(0.045, 0.045, 1.9, 24), darkMetal);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, BASE_T / 2, -BASE_D / 2 + 0.08);
  macbook.add(hinge);

  const lid = new Group();
  lid.position.set(0, BASE_T / 2, -BASE_D / 2 + 0.06);
  lid.rotation.x = reduceMotion ? OPEN_ANGLE : CLOSED_ANGLE;
  macbook.add(lid);

  const lidShell = new Mesh(makeSlab(LID_W, LID_H, LID_T, 0.17), aluminum);
  lidShell.position.y = LID_H / 2 - 0.02;
  lidShell.castShadow = true;
  lid.add(lidShell);

  const logo = new Mesh(
    new PlaneGeometry(0.62, 0.62),
    new MeshBasicMaterial({ map: makeLogoTexture(), transparent: true }),
  );
  logo.position.set(0, LID_H / 2 - 0.02, -LID_T / 2 - 0.002);
  logo.rotation.y = Math.PI;
  lid.add(logo);

  const bezel = new Mesh(makeSlab(3.18, 2.12, 0.012, 0.15), blackGlass);
  bezel.position.set(0, LID_H / 2 - 0.02, LID_T / 2 + 0.004);
  lid.add(bezel);

  const screen = new Mesh(
    new PlaneGeometry(3.08, 1.925),
    new MeshBasicMaterial({ color: new Color("#111111"), transparent: true, toneMapped: false }),
  );
  screen.position.set(0, LID_H / 2 - 0.02, LID_T / 2 + 0.011);
  lid.add(screen);

  fetch(initial.textureSrc)
    .then((response) => {
      if (!response.ok) throw new Error("Texture request failed");
      return response.blob();
    })
    .then((blob) => createImageBitmap(blob))
    .then((bitmap) => {
      if (cancelled) {
        bitmap.close?.();
        return;
      }
      const texture = roundedScreenTexture(bitmap);
      bitmap.close?.();
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      screen.material.map = texture;
      screen.material.color.set("#ffffff");
      screen.material.needsUpdate = true;
      textureDirty = true;
      scheduleTick();
    })
    .catch(() => {
      if (cancelled) return;
      reportError("Texture load failed");
    });

  const notch = new Mesh(makeSlab(0.52, 0.085, 0.012, 0.04), blackGlass);
  notch.position.set(0, LID_H - 0.1, LID_T / 2 + 0.012);
  lid.add(notch);
  const cameraDot = new Mesh(
    new CircleGeometry(0.018, 24),
    new MeshStandardMaterial({
      color: new Color("#16233f"),
      metalness: 0.2,
      roughness: 0.2,
    }),
  );
  cameraDot.position.set(0, LID_H - 0.1, LID_T / 2 + 0.019);
  lid.add(cameraDot);

  const ground = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -BASE_T / 2 - 0.02;
  ground.receiveShadow = true;
  macbook.add(ground);

  scene.add(new AmbientLight(new Color("#ffffff"), 0.35));
  const keyLight = new DirectionalLight(new Color("#ffffff"), 1.6);
  keyLight.position.set(2.5, 5, 3.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  scene.add(keyLight);
  const fillLight = new DirectionalLight(new Color("#cfe4ff"), 0.45);
  fillLight.position.set(-4, 2, 3);
  scene.add(fillLight);

  const environment = (() => {
    const faces = [];
    for (let face = 0; face < 6; face++) {
      const canvas = makeCanvas(32, 32);
      const ctx = canvas.getContext("2d");
      if (face === 2) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 32, 32);
      } else if (face === 3) {
        ctx.fillStyle = "#1c1c20";
        ctx.fillRect(0, 0, 32, 32);
      } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, 32);
        gradient.addColorStop(0, "#f2f4f8");
        gradient.addColorStop(0.5, "#8b8f98");
        gradient.addColorStop(1, "#26272b");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 32, 32);
      }
      faces.push(canvas);
    }
    const texture = new CubeTexture(faces);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  })();
  scene.environment = environment;
  scene.environmentIntensity = 0.55;

  function applyResize() {
    if (!width || !height) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    resizeDirty = true;
  }

  let lidAngle = lid.rotation.x;
  let yawAngle = macbook.rotation.y;
  let entranceStart = null;
  let lastTime = performance.now();

  function scheduleTick() {
    if (cancelled || tickQueued) return;
    tickQueued = true;
    rafId = scheduleFrame(tick);
  }

  function tick() {
    tickQueued = false;
    if (cancelled) return;
    const vh = viewportHeight;
    if (rect.bottom < -80 || rect.top > vh + 80) return;

    if (reduceMotion) {
      if (textureDirty || resizeDirty || scrollDirty) {
        renderer.render(scene, camera);
        textureDirty = false;
        resizeDirty = false;
        scrollDirty = false;
      }
      return;
    }

    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (entranceStart === null && rect.top < vh && rect.bottom > 0) {
      entranceStart = now;
    }
    const t01 = clamp01(((entranceStart === null ? 0 : now - entranceStart) - 150) / 1600);
    const entranceActive = t01 < 1;
    const settle = smoothstep((t01 - 0.8) / 0.2);
    const scrollFactor = clamp01((rect.bottom - 72) / (vh * 0.45));
    const targetYaw =
      MathUtils.lerp(START_YAW, FRONT_YAW, smoothstep(t01 / 0.45)) +
      Math.sin(now / 1000) * 0.04 * smoothstep(t01 / 0.45) * scrollFactor * (1 - settle);
    const targetLid = MathUtils.lerp(
      CLOSED_ANGLE,
      OPEN_ANGLE,
      smoothstep((t01 - 0.35) / 0.65) * scrollFactor,
    );

    lidAngle = MathUtils.damp(lidAngle, targetLid, 5, dt);
    yawAngle = MathUtils.damp(yawAngle, targetYaw, 5, dt);
    lid.rotation.x = lidAngle;
    macbook.rotation.y = yawAngle;
    macbook.position.y = Math.sin(now / 1000) * 0.03 * (1 - settle);

    const settled =
      !entranceActive &&
      Math.abs(targetLid - lidAngle) < 0.001 &&
      Math.abs(targetYaw - yawAngle) < 0.001;
    if (settled && !textureDirty && !resizeDirty && !scrollDirty) return;

    renderer.render(scene, camera);
    textureDirty = false;
    resizeDirty = false;
    scrollDirty = false;
    scheduleTick();
  }

  applyResize();
  scheduleTick();

  return {
    resize(message) {
      width = message.width;
      height = message.height;
      dpr = message.dpr;
      rect = message.rect;
      viewportHeight = message.viewportHeight;
      applyResize();
      scheduleTick();
    },
    scroll(message) {
      rect = message.rect;
      viewportHeight = message.viewportHeight;
      scrollDirty = true;
      scheduleTick();
    },
    setMotion(nextReducedMotion) {
      reduceMotion = nextReducedMotion;
      if (reduceMotion) {
        lidAngle = OPEN_ANGLE;
        yawAngle = FRONT_YAW;
        lid.rotation.x = OPEN_ANGLE;
        macbook.rotation.y = FRONT_YAW;
        macbook.position.y = 0;
        textureDirty = true;
        resizeDirty = true;
        scrollDirty = true;
      }
      scheduleTick();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelled = true;
      cancelFrame(rafId);
      canvas.removeEventListener?.("webglcontextlost", onContextLost);
      scene.environment?.dispose();
      scene.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((m) => {
            m.map?.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
    },
  };
}
