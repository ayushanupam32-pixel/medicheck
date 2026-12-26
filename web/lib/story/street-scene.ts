// The story page's picture: a rainy street at night. Someone with a small lantern walks towards a
// medicine shop; the rain stops, the street lamps come on one by one, and the notices on the walls,
// there all along, can finally be seen. That is what Medicheck does with public medicine data.
//
// Drawn with plain Canvas 2D from the scroll progress `p` (lib/story/timeline.ts) and the time `t`
// in seconds, which only adds small movements (rain, sway, flicker). Nothing is downloaded.
//
// Units: 1 u = 1% of the picture's height (or 1/75 of the width on a phone). The street is laid out
// in u along x; `X()` turns a place on the street into a place on the screen.

import { storyAt } from "@/lib/story/timeline";

type RGB = [number, number, number];
const NIGHT: RGB = [7, 11, 22];
const LAMP: RGB = [255, 196, 118];

const rgba = ([r, g, b]: RGB, a = 1) => `rgba(${r},${g},${b},${a})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/** The same "random" number for the same seed, so the street never changes between frames. */
const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** How far the lantern walks, and where the shop stands (both in u). */
const WALK = 150;
const SHOP = { from: WALK + 13, to: WALK + 57 };
/** The street lamps, and the order they come on in: first the ones around the walker. */
const LAMP_AT = [
  { at: 14, order: 0 },
  { at: 47, order: 0 },
  { at: 78, order: 1 },
  { at: 103, order: 2 },
  { at: 126, order: 3 },
  { at: 146, order: 4 },
  { at: 213, order: 5 },
];

type House = { x: number; w: number; h: number; seed: number };
const houses: House[] = [];
for (let x = -130, i = 0; x < WALK + 150; i++) {
  const w = 17 + rand(i) * 11;
  const next = x + w;
  // Leave the shop's place free.
  if (next > SHOP.from && x < SHOP.to) {
    if (x < SHOP.from - 6) houses.push({ x, w: SHOP.from - x, h: 40, seed: i });
    x = SHOP.to;
    continue;
  }
  houses.push({ x, w, h: 33 + rand(i + 40) * 17, seed: i });
  x = next;
}

/** Upright screens: the street is at the bottom and the text above it, not beside it. */
export const isTall = (width: number, height: number) => width < height * 0.9;

export type SceneOptions = { width: number; height: number; sign: string; font: string };

export function drawStreet(
  c: CanvasRenderingContext2D,
  { width: w, height: h, sign, font }: SceneOptions,
  p: number,
  t: number,
) {
  const s = storyAt(p);
  const tall = isTall(w, h);
  const u = tall ? w / 75 : h / 100;
  const ground = tall ? h - 13 * u : 81 * u;
  const actor = tall ? 12 * u : Math.max(w * 0.56, w - 80 * u);
  const cam = s.walk * WALK;
  const X = (x: number) => actor + (x - cam) * u;
  const seen = (from: number, to: number) => X(to) > -4 * u && X(from) < w + 4 * u;

  const glow = (x: number, y: number, r: number, colour: RGB, a: number) => {
    if (a <= 0.004) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(colour, a));
    g.addColorStop(0.35, rgba(colour, a * 0.38));
    g.addColorStop(1, rgba(colour, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  /** Light brightens what is below it without ever burning out to pure yellow. */
  const light = (draw: () => void) => {
    c.globalCompositeOperation = "screen";
    draw();
    c.globalCompositeOperation = "source-over";
  };

  // --- Sky -------------------------------------------------------------------------------------
  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, rgba(mix(NIGHT, [13, 21, 46], s.warm)));
  sky.addColorStop(0.6, rgba(mix([14, 21, 38], [40, 46, 84], s.warm)));
  sky.addColorStop(1, rgba(mix([22, 31, 51], [150, 108, 92], s.warm)));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  const clear = 1 - s.rain;
  for (let i = 0; i < 70; i++) {
    const twinkle = 0.6 + 0.4 * Math.sin(t * (0.5 + rand(i + 7)) + i);
    c.fillStyle = rgba([220, 230, 255], clear * twinkle * (0.25 + 0.5 * rand(i + 3)));
    const size = (0.12 + rand(i + 9) * 0.16) * u;
    c.fillRect(rand(i) * w, rand(i + 100) * ground * 0.6, size, size);
  }
  // Rain clouds, drifting; they thin out with the rain.
  for (let i = 0; i < 7; i++) {
    const x = ((rand(i + 20) * 1.4 + t * 0.004 * (1 + rand(i))) % 1.4) * w - 0.2 * w;
    glow(x, (6 + rand(i + 60) * 20) * u, (30 + rand(i) * 22) * u, [58, 72, 104], 0.34 * s.rain);
  }

  // --- Far houses ------------------------------------------------------------------------------
  const far = (depth: number, colour: RGB, base: number, seed: number) => {
    const step = 9 * u;
    const shift = cam * depth * u;
    const first = Math.floor(shift / step);
    for (let i = first - 1; i * step - shift < w; i++) {
      const x = i * step - shift;
      const top = ground - (base + rand(i + seed) * 20) * u;
      c.fillStyle = rgba(colour);
      c.fillRect(x, top, step + 1, ground - top);
      if (rand(i + seed + 5) > 0.5) {
        const on = Math.max(0.12, s.lamps[Math.floor(rand(i + seed + 8) * 6)] * 0.8);
        c.fillStyle = rgba(LAMP, on * 0.55);
        c.fillRect(x + (2 + rand(i) * 4) * u, top + (3 + rand(i + 2) * 6) * u, 0.9 * u, 1.3 * u);
      }
    }
  };
  far(0.12, mix([17, 25, 43], [58, 56, 88], s.warm), 34, 200);
  far(0.3, mix([13, 19, 34], [38, 39, 66], s.warm), 26, 300);
  // Mist between the far houses and the street.
  const mist = c.createLinearGradient(0, ground - 45 * u, 0, ground);
  mist.addColorStop(0, rgba([90, 110, 150], 0));
  mist.addColorStop(1, rgba(mix([70, 90, 130], [214, 150, 104], s.warm), 0.2));
  c.fillStyle = mist;
  c.fillRect(0, ground - 45 * u, w, 45 * u);

  // --- The street's houses ---------------------------------------------------------------------
  /** How much lamp light reaches a place on the street. */
  const litAt = (x: number) => {
    let sum = 0;
    LAMP_AT.forEach(({ at, order }) => {
      sum += s.lamps[order] * Math.max(0, 1 - Math.abs(at - x) / 24);
    });
    const shop = (0.25 + 0.75 * s.warm) * Math.max(0, 1 - Math.abs(SHOP.from + 22 - x) / 60);
    return Math.min(1, sum + shop * 0.7 + 0.5 * Math.max(0, 1 - Math.abs(cam - x) / 13));
  };

  for (const b of houses) {
    if (!seen(b.x, b.x + b.w)) continue;
    const x = X(b.x);
    const width = b.w * u;
    const top = ground - b.h * u;
    const lit = litAt(b.x + b.w / 2);
    const wall = mix(
      mix([19, 27, 45], [26, 30, 48], rand(b.seed + 1)),
      mix([88, 74, 80], [70, 72, 98], rand(b.seed + 2)),
      lit * 0.62,
    );
    c.fillStyle = rgba(wall);
    c.fillRect(x, top, width + 1, b.h * u);
    // Roof edge and the shadow between two houses.
    c.fillStyle = rgba(mix(wall, [180, 190, 220], 0.12));
    c.fillRect(x - 0.4 * u, top - 0.9 * u, width + 0.8 * u, 0.9 * u);
    c.fillStyle = rgba(NIGHT, 0.4);
    c.fillRect(x, top, 0.35 * u, b.h * u);

    // Upstairs windows; a few people are awake, more as the lamps come on.
    const cols = Math.floor(b.w / 7);
    for (let k = 0; k < cols; k++) {
      for (let row = 0; row < (b.h > 42 ? 2 : 1); row++) {
        const wx = x + ((k + 0.5) * b.w * u) / cols - 1.6 * u;
        const wy = top + (4.5 + row * 9) * u;
        const awake = rand(b.seed * 9 + k * 3 + row);
        const on = awake > 0.55 ? Math.max(awake > 0.9 ? 0.5 : 0, lit * 0.9) : 0;
        c.fillStyle = rgba(mix([10, 15, 27], [240, 184, 116], on));
        c.fillRect(wx, wy, 3.2 * u, 4.8 * u);
        c.fillStyle = rgba(wall);
        c.fillRect(wx + 1.45 * u, wy, 0.3 * u, 4.8 * u);
        c.fillStyle = rgba(mix(wall, [190, 196, 220], 0.16));
        c.fillRect(wx - 0.4 * u, wy + 4.8 * u, 4 * u, 0.5 * u);
      }
    }

    // Closed shutter with its ridges, and a sign board too dark to read at first.
    const sw = Math.min(b.w - 5, 13);
    const sx = x + 2 * u;
    const sy = ground - 15 * u;
    const metal = mix([24, 33, 52], [104, 100, 112], lit * 0.6);
    c.fillStyle = rgba(metal);
    c.fillRect(sx, sy, sw * u, 15 * u);
    c.fillStyle = rgba(NIGHT, 0.32);
    for (let r = 0; r < 10; r++) c.fillRect(sx, sy + r * 1.5 * u, sw * u, 0.35 * u);
    const board = mix(
      [20, 29, 49],
      [
        [74, 98, 150],
        [128, 84, 76],
        [84, 104, 100],
      ][b.seed % 3] as RGB,
      lit * 0.75,
    );
    c.fillStyle = rgba(board);
    c.fillRect(sx - 0.7 * u, sy - 4.6 * u, (sw + 1.4) * u, 3.8 * u);
    c.fillStyle = rgba([226, 230, 240], 0.06 + lit * 0.5);
    c.fillRect(sx + 1.2 * u, sy - 3.2 * u, sw * (0.45 + rand(b.seed) * 0.3) * u, 0.9 * u);

    // The notices on the wall: the facts that were there all along.
    const nx = sx + (sw + 1.1) * u;
    const room = b.w - sw - 3.6;
    if (room > 2.6) {
      for (let k = 0; k < Math.min(3, Math.floor(room / 3) + 1); k++) {
        const px = nx + (k % 2) * 3.4 * u;
        const py = ground - (13.5 - Math.floor(k / 2) * 5.6 - (k % 2) * 1.3) * u;
        if (k % 2 && room < 6.4) continue;
        c.save();
        c.translate(px, py);
        c.rotate((rand(b.seed + k) - 0.5) * 0.09);
        c.fillStyle = rgba(mix([30, 40, 62], [246, 238, 220], lit * 0.94));
        c.fillRect(0, 0, 2.8 * u, 4 * u);
        c.fillStyle = rgba(mix([24, 33, 52], [54, 66, 96], lit), 0.9);
        for (let r = 0; r < 4; r++) {
          c.fillRect(0.45 * u, (0.6 + r * 0.8) * u, (r === 3 ? 1.1 : 1.9) * u, 0.3 * u);
        }
        c.restore();
      }
    }
  }

  // --- The medicine shop ------------------------------------------------------------------------
  if (seen(SHOP.from, SHOP.to)) {
    const x = X(SHOP.from);
    const width = (SHOP.to - SHOP.from) * u;
    const open = 0.5 + 0.5 * s.warm;
    const top = ground - 41 * u;
    c.fillStyle = rgba(mix([34, 38, 56], [122, 96, 86], s.warm * 0.8));
    c.fillRect(x, top, width, 41 * u);
    c.fillStyle = rgba(mix([52, 58, 80], [170, 134, 110], s.warm * 0.8));
    c.fillRect(x - 0.6 * u, top - 1.2 * u, width + 1.2 * u, 1.2 * u);
    for (let k = 0; k < 4; k++) {
      c.fillStyle = rgba(mix([34, 34, 44], [250, 200, 132], open * (k === 2 ? 0.35 : 0.85)));
      c.fillRect(x + (4.6 + k * 10) * u, top + 3.4 * u, 4.6 * u, 6 * u);
    }

    // Inside: warm light, shelves full of boxes, someone at the counter.
    const ix = x + 3 * u;
    const iw = width - 6 * u;
    const iy = ground - 20 * u;
    const inside = c.createLinearGradient(0, iy, 0, ground);
    inside.addColorStop(0, rgba(mix([120, 84, 52], [255, 226, 170], open)));
    inside.addColorStop(1, rgba(mix([84, 58, 42], [240, 176, 104], open)));
    c.fillStyle = inside;
    c.fillRect(ix, iy, iw, 20 * u);
    const boxes: RGB[] = [
      [206, 222, 246],
      [246, 240, 226],
      [120, 152, 208],
      [226, 186, 140],
    ];
    for (let row = 0; row < 3; row++) {
      const y = iy + (5.2 + row * 4.2) * u;
      c.fillStyle = rgba([116, 76, 46], 0.75);
      c.fillRect(ix, y, iw, 0.45 * u);
      for (let k = 0, bx = 0.8; bx < iw / u - 2.4; k++) {
        const bw = 1.1 + rand(row * 31 + k) * 1.5;
        const bh = 1.5 + rand(row * 17 + k + 4) * 1.5;
        c.fillStyle = rgba(mix([96, 70, 52], boxes[(row + k) % 4], open), 0.92);
        c.fillRect(ix + bx * u, y - bh * u, bw * u, bh * u);
        bx += bw + 0.35;
      }
    }
    const kx = ix + iw * 0.58 + Math.sin(t * 0.5) * 0.15 * u;
    c.fillStyle = rgba([66, 46, 44]);
    c.beginPath();
    c.arc(kx, ground - 12.6 * u, 1.65 * u, 0, 7);
    c.fill();
    c.beginPath();
    c.roundRect(kx - 2.6 * u, ground - 10.6 * u, 5.2 * u, 8 * u, [2.2 * u, 2.2 * u, 0, 0]);
    c.fill();
    c.fillStyle = rgba(mix([62, 44, 36], [142, 92, 58], open));
    c.fillRect(ix + iw * 0.3, ground - 6.4 * u, iw * 0.7, 6.4 * u);
    c.fillStyle = rgba(mix([92, 66, 50], [214, 156, 100], open));
    c.fillRect(ix + iw * 0.3 - 0.5 * u, ground - 7 * u, iw * 0.7 + 0.5 * u, 0.8 * u);

    // Awning in Medicheck blue and paper white, then the sign.
    const ay = ground - 23.4 * u;
    const stripes = 11;
    for (let k = 0; k < stripes; k++) {
      const sx = x + (k * width) / stripes;
      c.fillStyle = rgba(
        k % 2 ? mix([52, 58, 76], [236, 226, 206], open) : mix([22, 38, 84], [44, 88, 206], open),
      );
      c.beginPath();
      c.moveTo(sx + 0.8 * u, ay);
      c.lineTo(sx + width / stripes + 0.4 * u, ay);
      c.lineTo(sx + width / stripes, ay + 4.4 * u);
      c.arc(sx + width / stripes / 2, ay + 4.4 * u, width / stripes / 2, 0, Math.PI);
      c.fill();
    }
    c.fillStyle = rgba(mix([20, 30, 58], [22, 44, 112], open));
    c.beginPath();
    c.roundRect(x + 2.4 * u, ground - 30.4 * u, width - 4.8 * u, 6.2 * u, 0.7 * u);
    c.fill();
    c.fillStyle = rgba(mix([120, 134, 170], [255, 246, 226], open));
    const px = x + 6.2 * u;
    const py = ground - 27.3 * u;
    c.fillRect(px - 0.5 * u, py - 1.7 * u, u, 3.4 * u);
    c.fillRect(px - 1.7 * u, py - 0.5 * u, 3.4 * u, u);
    c.font = `600 ${3.1 * u}px ${font}`;
    c.textBaseline = "middle";
    c.fillText(sign, px + 3.4 * u, py + 0.15 * u, width - 14 * u);
  }

  // --- Road --------------------------------------------------------------------------------------
  c.fillStyle = rgba(mix([30, 40, 62], [112, 92, 88], s.warm));
  c.fillRect(0, ground, w, 1.3 * u);
  const road = c.createLinearGradient(0, ground + 1.3 * u, 0, h);
  road.addColorStop(0, rgba(mix([17, 25, 42], [66, 58, 72], s.warm)));
  road.addColorStop(1, rgba(mix([8, 12, 24], [20, 24, 44], s.warm)));
  c.fillStyle = road;
  c.fillRect(0, ground + 1.3 * u, w, h - ground);

  /** A light's long reflection on the wet road: thin slices that shiver a little. */
  const reflect = (x: number, width: number, colour: RGB, a: number) => {
    if (a < 0.01) return;
    const top = ground + 1.6 * u;
    const slices = 34;
    const step = (h - top) / slices;
    for (let k = 0; k < slices; k++) {
      const wobble = Math.sin(t * 1.1 + k * 0.9 + x * 0.01) * (0.12 + k * 0.018) * u;
      const spread = width * (1 + k * 0.012) * (0.8 + 0.2 * Math.sin(k * 1.3 + t * 0.7));
      c.fillStyle = rgba(colour, a * (1 - k / slices) ** 1.4);
      c.beginPath();
      c.ellipse(x + wobble, top + (k + 0.5) * step, spread / 2, step * 0.62, 0, 0, 7);
      c.fill();
    }
  };

  // --- Lamps and the light they give --------------------------------------------------------------
  LAMP_AT.forEach(({ at, order }, i) => {
    if (!seen(at - 36, at + 36)) return;
    const x = X(at);
    const y = ground - 31 * u;
    const on = s.lamps[order];
    c.strokeStyle = rgba(mix([12, 17, 31], [44, 42, 56], on));
    c.lineCap = "round";
    c.lineWidth = 0.75 * u;
    c.beginPath();
    c.moveTo(x, ground + 0.6 * u);
    c.lineTo(x, y - 0.6 * u);
    c.quadraticCurveTo(x, y - 3 * u, x + 3.6 * u, y - 2.4 * u);
    c.stroke();
    c.fillStyle = rgba(mix([20, 27, 46], [255, 236, 196], on));
    c.beginPath();
    c.ellipse(x + 4.4 * u, y - 1.7 * u, 1.5 * u, 0.95 * u, 0, 0, 7);
    c.fill();
    const hum = 1 + Math.sin(t * 2.1 + i * 2) * 0.025;
    light(() => {
      glow(x + 4.4 * u, y - 1.4 * u, 30 * u * hum, LAMP, 0.42 * on);
      glow(x + 4.4 * u, y - 1.4 * u, 6 * u, [255, 226, 170], 0.75 * on);
      reflect(x + 4.4 * u, 3 * u, LAMP, 0.34 * on);
    });
  });
  light(() => {
    const x = X((SHOP.from + SHOP.to) / 2);
    const on = 0.3 + 0.7 * s.warm;
    glow(x, ground - 11 * u, (34 + 26 * s.warm) * u, LAMP, 0.26 * on);
    if (seen(SHOP.from, SHOP.to)) reflect(x, 34 * u, [255, 184, 104], 0.24 * on);
  });

  // --- The walker, umbrella and lantern -------------------------------------------------------------
  {
    // Steps follow the distance walked, so scrolling back walks back.
    const stride = Math.sin(cam * 0.62);
    const moving = 0.35 + 0.65 * (1 - smoothEdge(s.walk));
    const x = X(cam);
    const bob = Math.abs(stride) * 0.35 * u * moving + Math.sin(t * 1.4) * 0.08 * u;
    const y = ground + 0.6 * u - bob;
    const lanternX = x + 5.2 * u;
    const lanternY = y - 7.6 * u + Math.sin(t * 1.3) * 0.12 * u;
    const swing = Math.sin(t * 1.3 + cam * 0.3) * 0.1;
    const flicker = 0.94 + 0.04 * Math.sin(t * 9) + 0.02 * Math.sin(t * 23);

    light(() => {
      glow(lanternX, lanternY, 24 * u, LAMP, 0.5 * flicker);
      reflect(lanternX, 2.2 * u, LAMP, 0.42 * flicker);
    });

    const coat = rgba(mix([10, 15, 28], [38, 34, 50], s.warm));
    const edge = rgba(mix([70, 70, 88], [150, 116, 96], s.warm), 0.8);
    c.strokeStyle = coat;
    c.lineWidth = 1.5 * u;
    for (const side of [1, -1]) {
      const foot = side * stride * 2.3 * u * moving;
      c.beginPath();
      c.moveTo(x, y - 7 * u);
      c.lineTo(x + foot * 0.5 + 0.3 * u, y - 3.4 * u);
      c.lineTo(x + foot, y - 0.4 * u);
      c.stroke();
    }
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(x - 1.5 * u, y - 14.2 * u);
    c.quadraticCurveTo(x, y - 15.4 * u, x + 1.6 * u, y - 14.2 * u);
    c.lineTo(x + 2.5 * u, y - 5.2 * u);
    c.lineTo(x - 2.6 * u, y - 5.2 * u);
    c.fill();
    c.beginPath();
    c.arc(x + 0.3 * u, y - 16.2 * u, 1.55 * u, 0, 7);
    c.fill();
    // Lantern light on the front of the coat.
    c.strokeStyle = edge;
    c.lineWidth = 0.3 * u;
    c.beginPath();
    c.moveTo(x + 1.65 * u, y - 14 * u);
    c.lineTo(x + 2.45 * u, y - 5.4 * u);
    c.stroke();
    c.strokeStyle = coat;
    c.lineWidth = 1.15 * u;
    c.beginPath();
    c.moveTo(x + 0.8 * u, y - 13 * u);
    c.lineTo(x + 3.2 * u, y - 10.4 * u);
    c.lineTo(lanternX, lanternY - 2.7 * u);
    c.stroke();

    // The umbrella is folded away once the rain has gone.
    const up = smoothUp(s.rain);
    if (up > 0.02) {
      const top = y - 22.5 * u;
      c.save();
      c.translate(x + 0.2 * u, top + 4.4 * u);
      c.rotate(0.1 + Math.sin(t * 0.9) * 0.015);
      c.lineWidth = 0.35 * u;
      c.beginPath();
      c.moveTo(0, -4 * u);
      c.lineTo(0, 7 * u);
      c.stroke();
      const half = (0.9 + 6.6 * up) * u;
      c.fillStyle = rgba([24, 38, 78]);
      c.beginPath();
      c.moveTo(-half, 0.5 * u);
      c.quadraticCurveTo(-half * 0.8, -4.6 * u, 0, -4.8 * u);
      c.quadraticCurveTo(half * 0.8, -4.6 * u, half, 0.5 * u);
      for (let k = 3; k >= 0; k--) {
        const to = -half + (k * half) / 2;
        c.quadraticCurveTo(to + half / 4, -0.9 * u, to, 0.5 * u);
      }
      c.fill();
      c.restore();
    }

    c.save();
    c.translate(lanternX, lanternY - 2.6 * u);
    c.rotate(swing);
    c.strokeStyle = rgba([92, 74, 58]);
    c.lineWidth = 0.28 * u;
    c.beginPath();
    c.arc(0, 1 * u, 1 * u, Math.PI, 0);
    c.stroke();
    c.fillStyle = rgba([255, 222, 158], flicker);
    c.beginPath();
    c.roundRect(-1.05 * u, 1.3 * u, 2.1 * u, 2.7 * u, 0.5 * u);
    c.fill();
    c.fillStyle = rgba([74, 58, 48]);
    c.fillRect(-1.35 * u, 0.9 * u, 2.7 * u, 0.55 * u);
    c.fillRect(-1.35 * u, 3.9 * u, 2.7 * u, 0.6 * u);
    c.restore();
    light(() => glow(lanternX, lanternY, 5 * u, [255, 226, 170], 0.75 * flicker));
  }

  // --- Rain -------------------------------------------------------------------------------------
  if (s.rain > 0.01) {
    c.lineWidth = Math.max(1, 0.13 * u);
    for (const [layer, count, speed, length, a] of [
      [0, 120, 95, 3.2, 0.2],
      [1, 70, 150, 6, 0.3],
    ]) {
      c.strokeStyle = rgba([172, 192, 230], a * s.rain);
      c.beginPath();
      for (let i = 0; i < count; i++) {
        const seed = i + layer * 500;
        const y = ((rand(seed) * 130 + t * speed * (0.85 + rand(seed + 1) * 0.3)) % 130) - 12;
        const x = rand(seed + 2) * (w + 24 * u) - y * 0.16 * u;
        c.moveTo(x, (y * h) / 100);
        c.lineTo(x - length * 0.16 * u, ((y + length) * h) / 100);
      }
      c.stroke();
    }
    c.strokeStyle = rgba([172, 192, 230], 0.28 * s.rain);
    for (let i = 0; i < 26; i++) {
      const life = (t * 1.7 + rand(i)) % 1;
      const n = Math.floor(t * 1.7 + rand(i));
      c.globalAlpha = 1 - life;
      c.beginPath();
      c.ellipse(
        rand(i + n * 13) * w,
        ground + (2.5 + rand(i + n * 7) * 15) * u,
        life * 1.6 * u,
        life * 0.5 * u,
        0,
        0,
        7,
      );
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // --- The strip, close to the camera, that opens the story --------------------------------------
  if (s.strip > 0.005 && !tall) {
    const gone = 1 - s.strip;
    c.save();
    c.translate(w - 27 * u - gone * 16 * u, (78 + gone * 58) * u + Math.sin(t * 0.7) * 0.4 * u);
    c.rotate(-0.24 - gone * 0.3);
    c.scale(1 + gone * 0.35, 1 + gone * 0.35);
    c.globalAlpha = Math.min(1, s.strip * 2.2);
    const foil = c.createLinearGradient(-28 * u, -12 * u, 28 * u, 14 * u);
    const shine = 0.5 + 0.12 * Math.sin(t * 0.6);
    foil.addColorStop(0, "rgb(150,128,112)");
    foil.addColorStop(shine - 0.22, "rgb(82,92,122)");
    foil.addColorStop(shine, "rgb(140,150,180)");
    foil.addColorStop(shine + 0.2, "rgb(66,76,106)");
    foil.addColorStop(1, "rgb(38,46,72)");
    c.shadowColor = "rgba(0,0,0,.6)";
    c.shadowBlur = 5 * u;
    c.shadowOffsetY = 2 * u;
    c.fillStyle = foil;
    c.beginPath();
    c.roundRect(-28 * u, -12.5 * u, 56 * u, 25 * u, 1.8 * u);
    c.fill();
    c.shadowColor = "transparent";
    c.fillStyle = "rgba(255,255,255,.1)";
    for (let k = 0; k < 28; k++) c.fillRect((-27 + k * 2) * u, -12.5 * u, 0.12 * u, 25 * u);
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row < 2; row++) {
        const bx = (-21.6 + col * 10.8) * u;
        const by = (-5.9 + row * 11.8) * u;
        c.fillStyle = "rgba(14,20,38,.4)";
        c.beginPath();
        c.arc(bx + 0.4 * u, by + 0.7 * u, 4.5 * u, 0, 7);
        c.fill();
        const pill = c.createRadialGradient(bx - 1.7 * u, by - 1.7 * u, 0.3 * u, bx, by, 4.6 * u);
        pill.addColorStop(0, "rgb(255,238,212)");
        pill.addColorStop(0.45, "rgb(196,196,210)");
        pill.addColorStop(1, "rgb(92,102,134)");
        c.fillStyle = pill;
        c.beginPath();
        c.arc(bx, by, 4.1 * u, 0, 7);
        c.fill();
        c.fillStyle = "rgba(255,255,255,.5)";
        c.beginPath();
        c.ellipse(bx - 1.5 * u, by - 1.9 * u, 1.1 * u, 0.55 * u, -0.7, 0, 7);
        c.fill();
      }
    }
    c.restore();
  }

  // --- Warm air at the end, then a shade behind the text -------------------------------------------
  light(() => {
    glow(X(SHOP.from + 20), ground - 10 * u, Math.max(w, h) * 0.75, [226, 140, 74], 0.2 * s.warm);
  });
  const shade = tall
    ? c.createLinearGradient(0, 0, 0, h * 0.7)
    : c.createLinearGradient(0, 0, w * 0.62, 0);
  shade.addColorStop(0, rgba(NIGHT, 0.94));
  shade.addColorStop(0.6, rgba(NIGHT, 0.8));
  shade.addColorStop(1, rgba(NIGHT, 0));
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

/** 1 near the start and end of the walk, where the steps get smaller. */
const smoothEdge = (walk: number) => {
  const e = Math.max(0, 1 - Math.min(walk, 1 - walk) / 0.04);
  return e * e;
};
/** The umbrella stays up while there is real rain, and folds quickly after. */
const smoothUp = (rain: number) => Math.min(1, Math.max(0, (rain - 0.08) / 0.25));
