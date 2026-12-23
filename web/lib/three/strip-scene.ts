// The home page's one 3D scene: a matte medicine strip, a line of light that reads it from top to
// bottom, and a shield on which a tick forms when the reading is done. The shield is the brand's
// blue, not the green of a result: it means "checked", never "safe".
//
// Everything is built here from simple shapes (boxes, half-spheres, cylinders), so there is no 3D
// model to download. Plain three.js, no wrapper library. components/hero-scene.tsx decides
// whether this file is loaded at all; public/hero/strip.webp is a still of the same scene.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const BLUE = "#1d4ed8";
/** One loop: 3.6 s of reading, the tick, a long rest, then a quick reset. */
const LOOP = 9;
/** The moment shown in the still picture: strip read, tick drawn. */
export const STILL_AT = 6;

/** 0 to 1 with a soft start and end; clamped outside. */
const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

const matte = (color: string, roughness = 0.75) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export type StripScene = {
  /** Prepares the graphics card in the background, so the first drawing does not freeze the page. */
  prepare: () => Promise<unknown>;
  /** Draws the scene as it is `seconds` after the start. */
  draw: (seconds: number) => void;
  resize: (width: number, height: number) => void;
  /** The pointer, from -0.5 to 0.5 across the window: the planes shift a little for depth. */
  point: (x: number, y: number) => void;
  dispose: () => void;
};

/**
 * Builds the scene on a canvas. Throws when the browser has no WebGL, or only a slow software
 * version of it (`failIfMajorPerformanceCaveat`): the caller then keeps the still picture.
 */
export function createStripScene(canvas: HTMLCanvasElement, allowSlow = false): StripScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    failIfMajorPerformanceCaveat: !allowSlow,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.2, 11.5);

  scene.add(new THREE.HemisphereLight("#ffffff", "#c7d7f5", 1.7));
  const lamp = new THREE.DirectionalLight("#ffffff", 2.2);
  lamp.position.set(-3, 5, 7);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 8;
  Object.assign(lamp.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  scene.add(lamp);

  // Middle plane: the strip, with 2 x 4 tablets under clear domes.
  const strip = new THREE.Group();
  scene.add(strip);
  mesh(strip, new RoundedBoxGeometry(2.9, 4.5, 0.09, 5, 0.045), matte("#b9c8e2", 0.6));
  const dome = new THREE.SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.rotateX(Math.PI / 2);
  dome.scale(1, 1, 0.62);
  const tablet = new THREE.CylinderGeometry(0.35, 0.35, 0.16, 40);
  tablet.rotateX(Math.PI / 2);
  const clear = new THREE.MeshStandardMaterial({
    color: "#eef4ff",
    transparent: true,
    opacity: 0.34,
    roughness: 0.35,
  });
  const tablets: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const x = (col - 0.5) * 1.3;
      const y = 1.56 - row * 1.04;
      tablets.push(mesh(strip, tablet, matte("#ffffff"), x, y, 0.15) as (typeof tablets)[number]);
      mesh(strip, dome, clear, x, y, 0.05).castShadow = false;
    }
  }
  const unread = new THREE.Color("#ffffff");
  const read = new THREE.Color("#bfd3fb");

  // The reading light: a blue line with a soft sheet of light trailing above it.
  const scan = new THREE.Group();
  strip.add(scan);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true });
  const line = new THREE.Mesh(new RoundedBoxGeometry(3.3, 0.045, 0.05, 3, 0.02), lineMaterial);
  line.position.z = 0.5;
  const fade = document.createElement("canvas");
  fade.width = 4;
  fade.height = 128;
  const ink = fade.getContext("2d")!;
  const gradient = ink.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, "rgba(59,130,246,0)");
  gradient.addColorStop(1, "rgba(59,130,246,0.42)");
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 4, 128);
  const sheetTexture = new THREE.CanvasTexture(fade);
  const sheetMaterial = new THREE.MeshBasicMaterial({
    map: sheetTexture,
    transparent: true,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.1), sheetMaterial);
  sheet.position.set(0, 0.56, 0.49);
  scan.add(line, sheet);

  // Front plane: the shield, and a tick drawn along a curve.
  const outline = new THREE.Shape();
  outline.moveTo(0, 1);
  outline.bezierCurveTo(0.35, 0.78, 0.62, 0.7, 0.85, 0.68);
  outline.bezierCurveTo(0.88, -0.1, 0.6, -0.7, 0, -1);
  outline.bezierCurveTo(-0.6, -0.7, -0.88, -0.1, -0.85, 0.68);
  outline.bezierCurveTo(-0.62, 0.7, -0.35, 0.78, 0, 1);
  const shield = new THREE.Group();
  scene.add(shield);
  mesh(
    shield,
    new THREE.ExtrudeGeometry(outline, {
      depth: 0.16,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 6,
      curveSegments: 32,
    }),
    matte(BLUE, 0.6),
  );
  const tickPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.36, 0.02, 0.27),
      new THREE.Vector3(-0.1, -0.26, 0.27),
      new THREE.Vector3(0.4, 0.32, 0.27),
    ],
    false,
    "catmullrom",
    0,
  );
  const tick = new THREE.TubeGeometry(tickPath, 80, 0.075, 14);
  const tickLength = tick.index!.count;
  mesh(shield, tick, matte("#ffffff"));

  // Back plane: one capsule.
  const capsule = new THREE.Group();
  scene.add(capsule);
  for (const [color, turn] of [
    ["#93b4f8", 0],
    ["#ffffff", Math.PI],
  ] as const) {
    const half = new THREE.Group();
    const skin = matte(color);
    mesh(half, new THREE.CylinderGeometry(0.3, 0.3, 0.5, 40, 1, true), skin, 0, 0.25);
    const end = new THREE.SphereGeometry(0.3, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    mesh(half, end, skin, 0, 0.5);
    half.rotation.x = turn;
    capsule.add(half);
  }

  let px = 0;
  let py = 0;

  function draw(t: number) {
    const c = t % LOOP;
    const reading = ease(c / 3.6);
    const reset = ease((c - 8.3) / 0.7);
    const checked = ease((c - 3.6) / 0.9) * (1 - reset);
    const light = ease(c / 0.3) * (1 - ease((c - 3.4) / 0.4));
    const lineY = 2.2 - 4.4 * reading;

    strip.position.set(-0.25, 0, 0);
    strip.rotation.set(
      -0.16 + Math.sin(t * 0.5) * 0.03 - py * 0.12,
      -0.42 + Math.sin(t * 0.35) * 0.12 + px * 0.22,
      0.14,
    );
    scan.position.y = lineY;
    lineMaterial.opacity = sheetMaterial.opacity = light;
    for (const m of tablets) {
      m.material.color.copy(unread).lerp(read, lineY < m.position.y ? 1 - reset : 0);
    }

    shield.position.set(1.3 + px * 0.35, -1.35 + Math.sin(t * 0.8) * 0.05 - py * 0.2, 1.5);
    shield.scale.setScalar(0.82 + 0.12 * checked);
    shield.rotation.set(0, -0.28 + 0.14 * checked, 0.04);
    tick.setDrawRange(0, Math.floor((tickLength * checked) / 3) * 3);

    capsule.position.set(-2.4 - px * 0.2, 1.35 + Math.sin(t * 0.6) * 0.08, -0.8);
    capsule.rotation.set(0.4, t * 0.15, 0.75);

    renderer.render(scene, camera);
  }

  return {
    prepare: () => renderer.compileAsync(scene, camera),
    draw,
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Narrow boxes need the camera further back to keep the capsule and shield in the picture.
      camera.position.z = Math.max(11.5, 11.5 / camera.aspect);
      camera.updateProjectionMatrix();
    },
    point(x, y) {
      px = x;
      py = y;
    },
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      sheetTexture.dispose();
      renderer.dispose();
    },
  };
}
