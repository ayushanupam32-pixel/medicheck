import { describe, expect, it } from "vitest";
import {
  LAMPS,
  SCENES,
  markedWords,
  smoothstep,
  spring,
  storyAt,
  textScene,
} from "@/lib/story/timeline";

describe("story timeline", () => {
  it("starts dark and wet with the strip in view, ends dry, lit and warm", () => {
    const start = storyAt(0);
    expect([start.strip, start.walk, start.rain, start.warm]).toEqual([1, 0, 1, 0]);
    expect(start.lamps).toEqual(Array(LAMPS).fill(0));
    const end = storyAt(1);
    expect([end.strip, end.rain, end.warm]).toEqual([0, 0, 1]);
    expect(end.walk).toBeCloseTo(1);
    expect(end.lamps).toEqual(Array(LAMPS).fill(1));
  });

  it("lights the lamps one after the other", () => {
    const { lamps } = storyAt(0.55);
    for (let i = 1; i < LAMPS; i++) expect(lamps[i]).toBeLessThanOrEqual(lamps[i - 1]);
    expect(lamps[0]).toBe(1);
    expect(lamps[LAMPS - 1]).toBe(0);
  });

  it("only walks forward as the visitor scrolls down", () => {
    for (let p = 0.01; p <= 1; p += 0.01)
      expect(storyAt(p).walk).toBeGreaterThanOrEqual(storyAt(p - 0.01).walk);
  });
});

describe("text scenes", () => {
  const strength = (i: number, p: number) => {
    const { enter, leave } = textScene(i, p);
    return enter * (1 - leave);
  };
  it("shows the first at once and keeps the last", () => {
    expect(strength(0, 0)).toBe(1);
    expect(strength(SCENES - 1, 1)).toBe(1);
  });
  it("never shows two scenes on top of each other, and shows each fully in its middle", () => {
    for (let p = 0; p <= 1; p += 0.002) {
      const visible = [0, 1, 2, 3, 4].filter((i) => strength(i, p) > 0.02);
      expect(visible.length).toBeLessThanOrEqual(1);
    }
    for (let i = 0; i < SCENES; i++) expect(strength(i, (i + 0.5) / SCENES)).toBe(1);
  });
});

describe("spring", () => {
  it("reaches the target without ever passing it, at any frame rate", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 10]) {
      let s = { x: 0, v: 0 };
      for (let time = 0; time < 1.5; time += dt) {
        s = spring(s, 1, dt);
        expect(s.x).toBeLessThanOrEqual(1);
      }
      expect(s.x).toBeGreaterThan(0.999);
    }
  });
});

it("marks the words between stars and keeps the spaces", () => {
  const words = markedWords("Know it *in your hand*.");
  expect(words.map((w) => w.word).join("")).toBe("Know it in your hand.");
  expect(words.filter((w) => w.mark && w.word.trim()).map((w) => w.word)).toEqual([
    "in",
    "your",
    "hand",
  ]);
});

it("smoothstep is flat outside its range", () => {
  expect(smoothstep(0.2, 0.4, 0.1)).toBe(0);
  expect(smoothstep(0.2, 0.4, 0.3)).toBeCloseTo(0.5);
  expect(smoothstep(0.2, 0.4, 9)).toBe(1);
});
