"use client";

// Motion building blocks for the landing page and the inner pages. Every one of them stays still
// when the user has asked for reduced motion (the CSS rules live under
// `prefers-reduced-motion: no-preference` in globals.css; the framer-motion parts check
// useReducedMotion), and every piece of text stays readable by screen readers.
//
// Adapted from Skiper UI (https://skiper-ui.com, free tier, credited in the footer):
// - CountUp: skiper37 "Animated number" 004 (Number Flow counts up when the number comes into view).

import { useEffect, useRef } from "react";
import NumberFlow, { type Format } from "@number-flow/react";
import { useInView, useReducedMotion } from "framer-motion";
import { cn } from "cn";

/**
 * Fades and lifts its children into place the first time they scroll into view. With
 * `group`, each direct child arrives in turn (give children `style={{ "--i": n }}`).
 * Hidden only once JavaScript runs (the `js` class), so nothing is lost if it never does.
 */
export function Reveal({
  children,
  className,
  group = false,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  group?: boolean;
  as?: "div" | "ul" | "ol" | "section";
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.shown = "";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const props = group ? { "data-reveal-group": "" } : { "data-reveal": "" };
  return (
    <Tag ref={ref as never} className={className} {...props}>
      {children}
    </Tag>
  );
}

/** Counts up from 0 to `value` when it comes into view; screen readers get the final number. */
export function CountUp({
  value,
  locale,
  format,
  className,
}: {
  value: number;
  locale: string;
  format?: Format;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const shown = inView || reduce ? value : 0;
  return (
    <span ref={ref} className={cn("tabular", className)}>
      <span className="sr-only">{value.toLocaleString(`${locale}-IN`, format)}</span>
      <span aria-hidden="true">
        <NumberFlow value={shown} locales={`${locale}-IN`} format={format} />
      </span>
    </span>
  );
}
