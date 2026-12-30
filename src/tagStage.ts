import { TAG, type View } from "./tagShape.ts";
import type { ToWorker } from "./tag3d.worker.ts";

/** What a face of the tag shows. */
export type Face = { kind: "brand" } | { kind: "source"; label: string } | { kind: "blank" };

const FACE_W = 512;
const FACE_H = Math.round((FACE_W * (TAG.top - TAG.bottom)) / (TAG.half * 2));

/** Draws one enamel face. Long labels wrap, then shrink to fit. */
function paint(canvas: HTMLCanvasElement, face: Face) {
  const g = canvas.getContext("2d")!;
  const dark = face.kind === "brand";
  g.fillStyle = dark ? "#0f4c4a" : "#fbf7f0";
  g.fillRect(0, 0, FACE_W, FACE_H);
  g.fillStyle = g.strokeStyle = dark ? "#fbf7f0" : "#0f4c4a";
  g.lineCap = "round";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const middle = FACE_H * 0.6;

  if (face.kind === "blank") {
    // An empty line, waiting to be filled in.
    g.lineWidth = 7;
    g.globalAlpha = 0.45;
    g.setLineDash([4, 22]);
    g.beginPath();
    g.moveTo(110, middle);
    g.lineTo(FACE_W - 110, middle);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    return;
  }

  const words = (face.kind === "brand" ? "Tidewell" : face.label).split(" ");
  let size = 104;
  let lines: string[] = [];
  for (; size > 34; size -= 4) {
    g.font = `800 ${size}px "Bricolage Grotesque Variable", sans-serif`;
    lines = [];
    for (const word of words) {
      const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && g.measureText(joined).width <= FACE_W - 110) lines[lines.length - 1] = joined;
      else lines.push(word);
    }
    if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= FACE_W - 110)) break;
  }
  lines.forEach((line, i) => g.fillText(line, FACE_W / 2, middle + (i - (lines.length - 1) / 2) * size * 0.98));

  if (dark) {
    g.lineWidth = 13;
    g.beginPath();
    const y = middle + 105;
    g.moveTo(136, y);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(166 + i * 60, y + (i % 2 ? 34 : -34), 196 + i * 60, y);
    g.stroke();
  }
}

/** Faces are drawn here, where the page's fonts are loaded, and sent to the worker as pictures. */
function picture(face: Face) {
  const canvas = Object.assign(document.createElement("canvas"), { width: FACE_W, height: FACE_H });
  paint(canvas, face);
  return createImageBitmap(canvas);
}

/** The page's side of the 3D tag: one canvas, moved to wherever the tag should hang. */
export class TagStage {
  private host: HTMLElement | null = null;
  private view: View = "hero";
  private visible = false;
  private held: { id: number; x: number; moved: boolean } | null = null;
  private still = matchMedia("(prefers-reduced-motion: reduce)");
  private resize = new ResizeObserver(() => this.fit());
  private seen = new IntersectionObserver(([entry]) => {
    this.visible = entry.isIntersecting;
    this.run();
  });

  /** Null when the browser cannot draw 3D in a worker. */
  static async create() {
    const canvas = document.createElement("canvas");
    if (!("transferControlToOffscreen" in canvas)) return null;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "tag-canvas";
    const brand = await picture({ kind: "brand" });
    const worker = new Worker(new URL("./tag3d.worker.ts", import.meta.url), { type: "module" });
    const ready = new Promise<boolean>((done) => {
      worker.onmessage = (e) => done(e.data === "ready");
      worker.onerror = () => done(false);
    });
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "init", canvas: offscreen, brand } satisfies ToWorker, [offscreen, brand]);
    if (await ready) return new TagStage(canvas, worker);
    worker.terminate();
    return null;
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    private worker: Worker,
  ) {
    const still = () => this.send({ type: "still", on: this.still.matches });
    still();
    this.still.addEventListener("change", still);
    document.addEventListener("visibilitychange", () => this.run());
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !this.visible) return;
      this.send({ type: "lean", x: (e.clientX / innerWidth - 0.5) * 0.7, y: (e.clientY / innerHeight - 0.5) * 0.25 });
    });
    let scrolled = scrollY;
    const onScroll = () => {
      const by = Math.max(-60, Math.min(60, scrollY - scrolled));
      scrolled = scrollY;
      if (this.visible) this.send({ type: "nudge", by: by * 0.004 });
    };
    addEventListener("scroll", onScroll, { passive: true });
  }

  attach(host: HTMLElement, view: View) {
    this.host = host;
    this.view = view;
    this.visible = true;
    host.append(this.canvas);
    this.resize.disconnect();
    this.resize.observe(host);
    this.seen.disconnect();
    this.seen.observe(host);
    this.fit();
    this.run();
    this.send({ type: "nudge", by: 0.5 });
  }

  detach(host: HTMLElement) {
    if (this.host !== host) return;
    this.host = null;
    this.canvas.remove();
    this.resize.disconnect();
    this.seen.disconnect();
    this.run();
  }

  async show(face: Face) {
    const image = await picture(face);
    this.send({ type: "show", face: image }, [image]);
  }

  think(on: boolean) {
    this.send({ type: "think", on });
  }

  grab(e: PointerEvent) {
    this.held = { id: e.pointerId, x: e.clientX, moved: false };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    this.send({ type: "grab" });
  }

  pull(e: PointerEvent) {
    if (this.held?.id !== e.pointerId || !this.host) return;
    const by = e.clientX - this.held.x;
    if (Math.abs(by) > 5) this.held.moved = true;
    if (this.held.moved) this.send({ type: "pull", by: by / this.host.clientHeight });
  }

  release(e: PointerEvent) {
    if (this.held?.id !== e.pointerId) return;
    this.send({ type: "drop", tapped: !this.held.moved && e.type === "pointerup" });
    this.held = null;
  }

  private send(message: ToWorker, transfer: Transferable[] = []) {
    this.worker.postMessage(message, transfer);
  }

  private run() {
    this.send({ type: "run", on: Boolean(this.host) && this.visible && !document.hidden });
  }

  private fit() {
    if (!this.host) return;
    // Wider than its host, so a swinging tag is not cut off at the sides.
    const width = Math.round(this.host.clientWidth * 1.9);
    const height = this.host.clientHeight;
    if (!width || !height) return;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.send({ type: "size", width, height, ratio: Math.min(devicePixelRatio, 2), view: this.view });
  }
}
