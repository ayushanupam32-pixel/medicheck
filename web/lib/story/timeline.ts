// The timing of the story page's hero, as plain functions of the scroll progress (0 at the top of
// the hero, 1 at its end). No DOM here, so all of it is unit tested (tests/story.test.ts).

/** 0 before `from`, 1 after `to`, and a soft S-curve in between. */
export function smoothstep(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export const LAMPS = 6;

/** Everything in the picture that changes as the visitor scrolls. */
export function storyAt(p: number) {
  return {
    /** The medicine strip close to the camera: 1 = in view, 0 = gone. */
    strip: 1 - smoothstep(0.02, 0.17, p),
    /** How far along the street the lantern has walked. */
    walk: 0.55 * smoothstep(0.03, 0.95, p) + 0.45 * Math.min(1, Math.max(0, (p - 0.03) / 0.92)),
    rain: 1 - smoothstep(0.28, 0.66, p),
    /** The street lamps, lit one after the other from the lantern towards the shop. */
    lamps: Array.from({ length: LAMPS }, (_, i) => {
      const from = 0.4 + (i / (LAMPS - 1)) * 0.28;
      return smoothstep(from, from + 0.1, p);
    }),
    warm: smoothstep(0.58, 1, p),
  };
}

export const SCENES = 5;

/**
 * How far scene `i` (0 to 4) has arrived and left. Each has a fifth of the scroll. The first is
 * there from the start; the last never leaves.
 */
export function textScene(i: number, p: number) {
  const start = i / SCENES;
  const end = (i + 1) / SCENES;
  return {
    enter: i === 0 ? 1 : smoothstep(start, start + 0.055, p),
    leave: i === SCENES - 1 ? 0 : smoothstep(end - 0.045, end - 0.002, p),
  };
}

/**
 * One step of a critically damped spring: it follows the target as fast as it can without ever
 * swinging past it. The exact solution is used, so a slow frame cannot make it jump.
 */
export function spring(
  state: { x: number; v: number },
  target: number,
  seconds: number,
  stiffness = 14,
) {
  const d = state.x - target;
  const k = state.v + stiffness * d;
  const decay = Math.exp(-stiffness * seconds);
  return {
    x: target + (d + k * seconds) * decay,
    v: (state.v - stiffness * k * seconds) * decay,
  };
}

/** Splits "Know the medicine *in your hand*." into words, marking the ones between stars. */
export function markedWords(text: string): { word: string; mark: boolean }[] {
  let mark = false;
  return text
    .split(/(\*)/)
    .flatMap((part) => {
      if (part === "*") {
        mark = !mark;
        return [];
      }
      const marked = mark;
      return part.split(/(\s+)/).map((word) => ({ word, mark: marked }));
    })
    .filter(({ word }) => word !== "");
}
