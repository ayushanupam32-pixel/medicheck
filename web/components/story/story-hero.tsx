"use client";

// The hero of the story page: a sticky picture (lib/story/street-scene.ts) and five text scenes,
// both driven by how far the visitor has scrolled through a tall section.
//
// The text comes from the server as `children`, so it is readable without JavaScript. By default
// (phones, reduced motion, no JavaScript) story.css shows a still picture with all the text below
// it; only where the CINEMATIC query matches does the section become tall and sticky.

import { useEffect, useRef } from "react";
import { drawStreet, isTall } from "@/lib/story/street-scene";
import { SCENES, spring, textScene } from "@/lib/story/timeline";

/** Keep in step with the same query in story.css. */
const CINEMATIC =
  "(min-width: 768px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)";
/** The moment shown in the still version: the shop is reached, the lamps are lit. */
const STILL = { p: 0.95, t: 12.3 };

export function StoryHero({ children, sign }: { children: React.ReactNode; sign: string }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = section.current;
    const box = stage.current;
    const picture = canvas.current;
    const c = picture?.getContext("2d");
    if (!el || !box || !picture || !c) return;

    const cinematic = matchMedia(CINEMATIC);
    const font = getComputedStyle(el).getPropertyValue("--story-serif") || "serif";
    const scenes = [...el.querySelectorAll<HTMLElement>("[data-scene]")];
    // Even where there is room for the cinematic version, the text may not fit in one screen (large
    // text, a very short window). Then `data-still` switches story.css back to the still version.
    const moving = () => cinematic.matches && !el.hasAttribute("data-still");
    const checkFit = () => {
      el.removeAttribute("data-still");
      const fits = scenes.every((s) => s.scrollHeight <= s.clientHeight + 1);
      if (cinematic.matches && !fits) el.setAttribute("data-still", "");
    };
    let size = { width: 0, height: 0 };
    let state = { x: 0, v: 0 };
    let visible = true;
    let frame = 0;
    let last = 0;

    const target = () => {
      const top = parseFloat(getComputedStyle(box).top) || 0;
      const range = el.offsetHeight - box.offsetHeight;
      return Math.min(1, Math.max(0, (top - el.getBoundingClientRect().top) / range));
    };
    const draw = (p: number, t: number) => drawStreet(c, { ...size, sign, font }, p, t);
    const showText = (p: number) =>
      scenes.forEach((scene, i) => {
        const { enter, leave } = textScene(i, p);
        scene.style.setProperty("--enter", enter.toFixed(3));
        scene.style.setProperty("--leave", leave.toFixed(3));
        scene.toggleAttribute("data-on", enter > 0.5 && leave < 0.5);
      });

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      state = spring(state, target(), seconds);
      showText(state.x);
      draw(state.x, now / 1000);
    };
    // Draw only while the hero is on screen and the tab is in front.
    const play = () => {
      cancelAnimationFrame(frame);
      if (!moving()) {
        draw(STILL.p, STILL.t);
      } else if (visible && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const resize = () => {
      const before = moving();
      checkFit();
      const { width, height } = picture.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio, 1.5);
      size = { width, height };
      el.toggleAttribute("data-tall", isTall(width, height));
      picture.width = Math.round(width * ratio);
      picture.height = Math.round(height * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (moving()) {
        // Opened halfway down (a reload, the back button): start there, without a rush through.
        state = { x: target(), v: 0 };
        showText(state.x);
        draw(state.x, performance.now() / 1000);
      } else draw(STILL.p, STILL.t);
      if (before !== moving()) play();
    };
    // Tabbing to a button in a scene that is not showing brings that scene up.
    const focus = (e: FocusEvent) => {
      const i = scenes.findIndex((s) => s.contains(e.target as Node));
      if (i < 0 || !moving() || scenes[i].hasAttribute("data-on")) return;
      const range = el.offsetHeight - box.offsetHeight;
      const top = parseFloat(getComputedStyle(box).top) || 0;
      scrollTo({
        top: el.getBoundingClientRect().top + scrollY - top + (range * (i + 0.5)) / SCENES,
      });
    };
    const change = () => {
      resize();
      play();
    };

    const inView = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    const sized = new ResizeObserver(resize);
    resize();
    inView.observe(box);
    sized.observe(picture);
    // The headings change size with the large-text setting.
    scenes.forEach((s) => sized.observe(s.firstElementChild!));
    cinematic.addEventListener("change", change);
    document.addEventListener("visibilitychange", play);
    el.addEventListener("focusin", focus);
    // The shop's sign is drawn with a web font: draw the still picture again once it is there.
    document.fonts.ready.then(() => !moving() && draw(STILL.p, STILL.t));
    return () => {
      cancelAnimationFrame(frame);
      inView.disconnect();
      sized.disconnect();
      cinematic.removeEventListener("change", change);
      document.removeEventListener("visibilitychange", play);
      el.removeEventListener("focusin", focus);
    };
  }, [sign]);

  return (
    <section ref={section} className="story-hero">
      <div ref={stage} className="story-stage">
        <canvas ref={canvas} aria-hidden="true" className="story-canvas" />
        {children}
      </div>
    </section>
  );
}
