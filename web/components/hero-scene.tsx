"use client";

// The hero's picture: a still image that every visitor gets straight away, and the same scene in
// moving 3D on top of it for phones and computers that can run it smoothly. The 3D code (about
// 130 KB) is downloaded only after the page has loaded and is idle, never:
//   - with "reduce motion" switched on, or data saver on;
//   - on phones with little memory or few processor cores;
//   - without real graphics hardware (createStripScene throws and the picture stays).
// It is decoration, so screen readers skip it.

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { StripScene } from "@/lib/three/strip-scene";

function canRun3d() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  // Not in every browser, so not in TypeScript's list; missing means "no reason to say no".
  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (device.connection?.saveData) return false;
  return (device.deviceMemory ?? 8) >= 4 && (device.hardwareConcurrency ?? 4) >= 4;
}

export function HeroScene() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || !canvas.current || !canRun3d()) return;
    let scene: StripScene | null = null;
    let frame = 0;
    let stopped = false;
    let start = 0;
    let visible = true;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      scene?.draw((now - start) / 1000);
    };
    // Draw only while the hero is on screen and the tab is in front: it saves battery.
    const play = () => {
      cancelAnimationFrame(frame);
      if (scene && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const resize = () => scene?.resize(el.clientWidth, el.clientHeight);
    const point = (e: PointerEvent) => {
      if (e.pointerType === "mouse")
        scene?.point(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    };
    const inView = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    const sized = new ResizeObserver(resize);
    // "Reduce motion" switched on while the page is open: back to the still picture.
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      inView.disconnect();
      sized.disconnect();
      removeEventListener("pointermove", point);
      document.removeEventListener("visibilitychange", play);
      motion.removeEventListener("change", still);
      scene?.dispose();
      scene = null;
    };
    const still = () => {
      stop();
      setMoving(false);
    };

    const load = async () => {
      try {
        const { createStripScene, STILL_AT } = await import("@/lib/three/strip-scene");
        if (stopped || !canvas.current) return;
        scene = createStripScene(canvas.current);
        resize();
        await scene.prepare();
        if (stopped) return;
        // Start at the moment the still picture shows, so the change is not noticed.
        start = performance.now() - STILL_AT * 1000;
        scene.draw(STILL_AT);
        setMoving(true);
        inView.observe(el);
        sized.observe(el);
        addEventListener("pointermove", point);
        document.addEventListener("visibilitychange", play);
        motion.addEventListener("change", still);
      } catch {
        // No WebGL, or the download failed: the still picture is already there.
      }
    };
    // Safari has no requestIdleCallback; a short wait after loading does the same job there.
    const idle = "requestIdleCallback" in window;
    const waiting = idle
      ? requestIdleCallback(load, { timeout: 4000 })
      : window.setTimeout(load, 1200);

    return () => {
      if (idle) cancelIdleCallback(waiting);
      else clearTimeout(waiting);
      stop();
    };
  }, []);

  return (
    <div
      ref={box}
      aria-hidden="true"
      data-hero-scene={moving ? "3d" : "still"}
      className="relative mx-auto aspect-[10/9] w-full max-w-xl bg-[radial-gradient(circle_at_50%_48%,var(--stage),transparent_68%)]"
    >
      <Image
        src="/hero/strip.webp"
        alt=""
        fill
        sizes="(min-width: 1024px) 36rem, 92vw"
        loading="eager"
        className={`object-contain ${moving ? "opacity-0" : ""}`}
      />
      <canvas ref={canvas} className={`absolute inset-0 size-full ${moving ? "" : "opacity-0"}`} />
    </div>
  );
}
