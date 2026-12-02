import { INTRO_CARDS, INTRO_TIMING as T } from "./intro-config";

export type Rect = { x: number; y: number; width: number; height: number };
export type IntroLayout = ReturnType<typeof introLayout>;
export const progress = (time: number, start: number, end: number) => Math.max(0, Math.min(1, (time - start) / (end - start)));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const ease = (p: number) => p * p * (3 - 2 * p);

export function introLayout(width: number, height: number, input: Rect, send: Rect, target: Rect) {
  const cardWidth = Math.min(240, width * 0.235, height * 0.35);
  return {
    width, height, input, send, target, cardWidth, cx: width / 2, cy: height / 2,
    rx: Math.max(0, Math.min(width * 0.35, (width - cardWidth) / 2 - 12)),
    ry: Math.max(0, Math.min(height * 0.32, (height - cardWidth / 1.84) / 2 - 48)),
    logoSize: Math.min(300, width * 0.62, height * 0.58),
  };
}

export function orbitPoint(index: number, turns: number, l: IntroLayout) {
  const angle = -Math.PI / 2 + index * 2 * Math.PI / 5 + turns * 2 * Math.PI;
  return { x: l.cx + Math.cos(angle) * l.rx, y: l.cy + Math.sin(angle) * l.ry };
}

export function cardFrame(index: number, time: number, l: IntroLayout) {
  const ratio = INTRO_CARDS[index].ratio;
  const orbit = orbitPoint(index, 2 * ease(progress(time, T.orbit, T.converge)), l);
  if (time >= T.orbit) {
    const p = ease(progress(time, T.converge, T.assembled));
    const width = l.cardWidth * mix(1, 0.12, p);
    return {
      x: mix(orbit.x, l.cx, p) - width / 2,
      y: mix(orbit.y, l.cy, p) - width / ratio / 2,
      width, reveal: 1, opacity: 1 - progress(time, T.converge + 100, T.assembled - 80),
    };
  }
  const start = index === 0 ? T.send : T.send + 180 + (index - 1) * 90;
  const p = ease(progress(time, start, T.orbit));
  const width = mix(index === 0 ? l.input.width : l.cardWidth * 0.6, l.cardWidth, p);
  // Supporting cards emerge in their own orbit sectors, never from a shared stack.
  const originCenterX = index === 0 ? l.input.x + l.input.width / 2 : mix(l.cx, orbit.x, 0.88);
  const originY = index === 0 ? l.input.y : orbit.y - width / ratio / 2 + Math.min(24, l.height * 0.025);
  const initialReveal = Math.min(1, l.input.height / (l.input.width / ratio));
  const revealProgress = progress(time, start, T.orbit);
  const reveal = index === 0
    ? (revealProgress < 0.12 ? initialReveal * revealProgress / 0.12 : mix(initialReveal, 1, (revealProgress - 0.12) / 0.88))
    : 1;
  return {
    x: mix(originCenterX, orbit.x, p) - width / 2,
    y: mix(originY, orbit.y - width / ratio / 2, p),
    width, reveal, opacity: index === 0 ? Number(time >= start) : progress(time, start, start + 220),
  };
}

// Five wedges of the original logo assemble without introducing a second logo design.
export function fragmentClip(index: number) {
  const point = (angle: number) => `${50 + Math.cos(angle) * 100}% ${50 + Math.sin(angle) * 100}%`;
  const angle = -Math.PI / 2 + index * 2 * Math.PI / 5;
  return `polygon(50% 50%, ${point(angle - Math.PI / 5)}, ${point(angle + Math.PI / 5)})`;
}

export function logoFrame(time: number, l: IntroLayout): Rect {
  const p = ease(progress(time, T.flight, T.end));
  return {
    x: mix(l.cx - l.logoSize / 2, l.target.x, p),
    y: mix(l.cy - l.logoSize / 2, l.target.y, p),
    width: mix(l.logoSize, l.target.width, p),
    height: mix(l.logoSize, l.target.height, p),
  };
}
