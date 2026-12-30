// One tag, drawn twice: as SVG straight away, and in 3D once Three.js has loaded.
// Both use these numbers (y up, the ring hole near y = 0.75) so the swap is not noticeable.
export const TAG = { half: 0.8, top: 1.11, bottom: -0.99, cut: 0.45, holeY: 0.75, hole: 0.15 };

/** The part of the scene a host shows: top edge and visible height. */
export const VIEWS = {
  hero: { top: 2, height: 3.4 },
  chat: { top: 1.32, height: 2.5 },
} as const;
export type View = keyof typeof VIEWS;

export const corners = ({ half, top, bottom, cut } = TAG): [number, number][] => [
  [-half + cut, top],
  [half - cut, top],
  [half, top - cut],
  [half, bottom],
  [-half, bottom],
  [-half, top - cut],
];
