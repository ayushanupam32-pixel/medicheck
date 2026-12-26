"use client";

import { useEffect, useRef } from "react";

/**
 * Marks its element with `data-in` the first time it is on screen, so the animations in story.css
 * play once. The hidden starting states apply only when JavaScript runs and motion is welcome.
 */
export function Once({
  children,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "li" | "section" | "article";
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.in = "";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} data-once="" className={className}>
      {children}
    </Tag>
  );
}
