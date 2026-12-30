// The 3D tag. Runs in a worker, so building the scene and drawing it never hold up the page.
import {
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Path,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { corners, TAG, VIEWS, type View } from "./tagShape.ts";

export type ToWorker =
  | { type: "init"; canvas: OffscreenCanvas; brand: ImageBitmap }
  | { type: "size"; width: number; height: number; ratio: number; view: View }
  | { type: "run"; on: boolean }
  | { type: "still"; on: boolean }
  | { type: "think"; on: boolean }
  | { type: "show"; face: ImageBitmap }
  | { type: "nudge"; by: number }
  | { type: "lean"; x: number; y: number }
  | { type: "grab" }
  | { type: "pull"; by: number }
  | { type: "drop"; tapped: boolean };

const PIVOT = 3.2; // the chain hangs from above the visible area

function tagShape(inset: number, round: number, hole: number) {
  const points = corners({ ...TAG, half: TAG.half - inset, top: TAG.top - inset, bottom: TAG.bottom + inset, cut: TAG.cut - inset * 0.5 }).map(([x, y]) => new Vector2(x, y));
  const shape = new Shape();
  points.forEach((p, i) => {
    const before = points.at(i - 1)!;
    const after = points[(i + 1) % points.length];
    const start = p.clone().add(before.clone().sub(p).setLength(round));
    const end = p.clone().add(after.clone().sub(p).setLength(round));
    if (i === 0) shape.moveTo(start.x, start.y);
    else shape.lineTo(start.x, start.y);
    shape.quadraticCurveTo(p.x, p.y, end.x, end.y);
  });
  shape.closePath();
  shape.holes.push(new Path().absarc(0, TAG.holeY, hole, 0, Math.PI * 2, true));
  return shape;
}

function build(canvas: OffscreenCanvas, brand: ImageBitmap) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 0.1, 50);
  const chain = new Group();
  const tag = new Group();
  const faces: Texture[] = [];

  const room = new PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  room.dispose();
  const key = new DirectionalLight("#fff3df", 2.4);
  key.position.set(-3, 4, 6);
  scene.add(key);

  const brass = new MeshStandardMaterial({ color: "#b98742", metalness: 1, roughness: 0.3 });
  const plate = new ExtrudeGeometry(tagShape(0.03, 0.16, TAG.hole), { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 20 });
  plate.translate(0, -TAG.holeY, -0.05);
  tag.add(new Mesh(plate, brass));

  // Enamel panels set into the brass, front and back.
  const panel = new ShapeGeometry(tagShape(0.1, 0.13, TAG.hole + 0.07), 20);
  const at = panel.getAttribute("position");
  const uv = panel.getAttribute("uv");
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + TAG.half) / (TAG.half * 2), (TAG.top - at.getY(i)) / (TAG.top - TAG.bottom));
  panel.translate(0, -TAG.holeY, 0);
  for (const side of [0, 1]) {
    const texture = new Texture(brand);
    texture.flipY = false; // image bitmaps cannot be flipped on upload, so the panel is mapped top-down
    texture.needsUpdate = true;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    const mesh = new Mesh(panel, new MeshPhysicalMaterial({ map: texture, roughness: 0.6, envMapIntensity: 0.25, specularIntensity: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.2 }));
    mesh.position.z = side ? -0.083 : 0.083;
    mesh.rotation.y = side ? Math.PI : 0;
    tag.add(mesh);
    faces.push(texture);
  }

  // A ring through the hole, then links up and out of sight.
  const ring = new Mesh(new TorusGeometry(0.2, 0.032, 12, 40), brass);
  ring.rotation.y = Math.PI / 2;
  ring.position.y = TAG.holeY - PIVOT + 0.18;
  chain.add(ring);
  const link = new TorusGeometry(0.085, 0.024, 10, 24);
  for (let y = ring.position.y + 0.3, i = 0; y < 0.1; y += 0.19, i++) {
    const mesh = new Mesh(link, brass);
    mesh.position.y = y;
    mesh.scale.y = 1.45;
    mesh.rotation.y = i % 2 ? Math.PI / 2 : 0;
    chain.add(mesh);
  }

  tag.position.y = TAG.holeY - PIVOT;
  chain.add(tag);
  chain.position.y = PIVOT;
  scene.add(chain);

  return { renderer, scene, camera, chain, tag, faces };
}

let stage: ReturnType<typeof build> | null = null;
let running = false;
let still = false;
let thinking = false;
let frame = 0;
let last = 0;

// Angles and speeds: the chain's swing, the tag trailing behind it, and its spin.
let swing = 0.16;
let swingV = 0;
let trail = 0;
let trailV = 0;
let spin = 0;
let spinV = 0;
let spinTo = 0;
const lean = new Vector2();
const leanTo = new Vector2();
let heldFrom: number | null = null;
let dragging = false;

function draw() {
  if (!stage) return;
  stage.chain.rotation.z = swing;
  stage.tag.rotation.set(lean.y, spin + lean.x + swing * 0.9, trail);
  stage.renderer.render(stage.scene, stage.camera);
}

function wake() {
  if (frame || !running || !stage) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(now: number) {
  frame = 0;
  if (!running) return;
  const time = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;

  if (still) {
    swing = swingV = trail = trailV = spinV = 0;
    spin = spinTo;
    lean.set(0, 0);
    return draw();
  }

  // Small fixed steps keep the springs steady when frames are slow.
  const steps = Math.max(1, Math.ceil(time / 0.008));
  const dt = time / steps;
  for (let i = 0; i < steps; i++) {
    const push = thinking ? Math.sin(now / 330) * 1.3 : 0;
    const pull = dragging ? 0 : -14 * Math.sin(swing) - 1.1 * swingV + push;
    if (!dragging) {
      swingV += pull * dt;
      swing += swingV * dt;
    }
    trailV += (-60 * trail - 5 * trailV - pull * 0.8) * dt;
    trail += trailV * dt;
    spinV += (-26 * (spin - spinTo) - 6.4 * spinV) * dt;
    spin += spinV * dt;
  }
  lean.lerp(leanTo, 1 - Math.exp(-time * 6));
  draw();

  const moving = Math.abs(swing) + Math.abs(swingV) + Math.abs(trailV) + Math.abs(spinV) + Math.abs(spin - spinTo) > 0.004 || lean.distanceTo(leanTo) > 0.002;
  // Nothing is drawn while the tag hangs still, which saves battery.
  if (moving || thinking || dragging) frame = requestAnimationFrame(tick);
}

async function start(canvas: OffscreenCanvas, brand: ImageBitmap) {
  try {
    if (!new OffscreenCanvas(1, 1).getContext("webgl2")) throw new Error("No WebGL");
    const made = build(canvas, brand);
    await made.renderer.compileAsync(made.scene, made.camera);
    stage = made;
    postMessage("ready");
  } catch {
    postMessage("unavailable");
  }
}

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  switch (data.type) {
    case "init":
      return void start(data.canvas, data.brand);
    case "size": {
      if (!stage) return;
      const { top, height } = VIEWS[data.view];
      const { renderer, camera } = stage;
      renderer.setPixelRatio(data.ratio);
      renderer.setSize(data.width, data.height, false);
      camera.aspect = data.width / data.height;
      camera.position.set(0, top - height / 2, height / 2 / Math.tan((camera.fov * Math.PI) / 360));
      camera.updateProjectionMatrix();
      draw();
      break;
    }
    case "run":
      running = data.on;
      break;
    case "still":
      still = data.on;
      break;
    case "think":
      thinking = data.on;
      break;
    case "show": {
      // Goes on the side facing away, which then spins round to the front.
      if (!stage) return;
      const turns = Math.round(spinTo / Math.PI);
      const hidden = stage.faces[Math.abs(turns) % 2 ? 0 : 1];
      hidden.image = data.face;
      hidden.needsUpdate = true;
      spinTo = (turns + 3) * Math.PI;
      swingV += 0.35;
      break;
    }
    case "nudge":
      swingV += data.by;
      break;
    case "lean":
      leanTo.set(data.x, data.y);
      break;
    case "grab":
      heldFrom = swing;
      break;
    case "pull": {
      if (heldFrom === null || still) return;
      const next = Math.max(-0.5, Math.min(0.5, heldFrom + data.by));
      swingV = (next - swing) * 12;
      swing = next;
      dragging = true;
      break;
    }
    case "drop":
      heldFrom = null;
      dragging = false;
      if (data.tapped) spinTo += Math.PI * 2;
  }
  wake();
};
