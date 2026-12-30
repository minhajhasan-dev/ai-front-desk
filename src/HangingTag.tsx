import { useEffect, useRef, useState } from "react";
import { TagStage, type Face } from "./tagStage.ts";
import { corners, TAG, VIEWS, type View } from "./tagShape.ts";

let stage: TagStage | null = null;
let loading: Promise<TagStage | null> | null = null;

/** Starts the 3D worker once the page is loaded and idle. Null when 3D is not available. */
function loadStage() {
  loading ??= (async () => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return null;
    if (document.readyState !== "complete") await new Promise((done) => addEventListener("load", done, { once: true }));
    await new Promise<void>((done) => ("requestIdleCallback" in window ? requestIdleCallback(() => done(), { timeout: 3000 }) : setTimeout(done, 300)));
    await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
    return (stage = await TagStage.create());
  })();
  return loading;
}

/** Turns the tag to a new face. Does nothing until the 3D version is ready. */
export const showOnTag = (face: Face) => void stage?.show(face);
export const tagThinking = (on: boolean) => stage?.think(on);

/** The tag as a drawing: shown first, and kept if 3D is not available. */
export function TagDrawing({ view, className }: { view: View; className?: string }) {
  const { top, height } = VIEWS[view];
  const path = `M${corners()
    .map(([x, y]) => `${x} ${-y}`)
    .join("L")}Z`;
  return (
    <svg aria-hidden viewBox={`-1 ${-top} 2 ${height}`} className={className}>
      <path d={`M0 -4V${-TAG.holeY - 0.1}`} stroke="#c8974a" strokeWidth=".07" strokeDasharray=".14 .05" />
      <path d={path} fill="#0f4c4a" stroke="#c8974a" strokeWidth=".09" strokeLinejoin="round" />
      <circle cy={-TAG.holeY} r={TAG.hole} fill="var(--color-paper)" stroke="#c8974a" strokeWidth=".07" />
      <text y=".22" textAnchor="middle" fontSize=".325" fontWeight="800" fill="#fbf7f0" className="font-display">
        Tidewell
      </text>
      <path d="M-.375 .47q.094-.106.1875 0t.1875 0 .1875 0 .1875 0" fill="none" stroke="#fbf7f0" strokeWidth=".04" strokeLinecap="round" />
    </svg>
  );
}

/** A place for the tag to hang. Only the active place holds the one 3D canvas. */
export function HangingTag({ view, active, className = "" }: { view: View; active: boolean; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!active) return;
    let gone = false;
    const element = host.current!;
    void loadStage().then((made) => {
      if (gone || !made) return;
      made.attach(element, view);
      setLive(true);
    });
    return () => {
      gone = true;
      stage?.detach(element);
      setLive(false);
    };
  }, [active, view]);

  return (
    <div ref={host} aria-hidden data-live={live || undefined} className={`tag-host ${className}`}>
      <TagDrawing view={view} className="tag-drawing" />
      <div
        className="tag-grip"
        onPointerDown={(e) => stage?.grab(e.nativeEvent)}
        onPointerMove={(e) => stage?.pull(e.nativeEvent)}
        onPointerUp={(e) => stage?.release(e.nativeEvent)}
        onPointerCancel={(e) => stage?.release(e.nativeEvent)}
      />
    </div>
  );
}
