"use client";

import { useEffect } from "react";

/**
 * Lenis smooth scrolling, on this page only and only for a mouse wheel: touch screens keep their
 * own scrolling, and with "reduce motion" on it never starts (its code is not even downloaded).
 */
export function SmoothScroll() {
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover)").matches) return;
    let stop = () => {};
    let left = false;
    import("lenis").then(({ default: Lenis }) => {
      if (left) return;
      const lenis = new Lenis({
        autoRaf: true,
        anchors: true,
        // The menu sheet scrolls by itself; the page behind it must stay still.
        prevent: () => !!document.querySelector('[role="dialog"]'),
      });
      stop = () => lenis.destroy();
    });
    return () => {
      left = true;
      stop();
    };
  }, []);
  return null;
}
