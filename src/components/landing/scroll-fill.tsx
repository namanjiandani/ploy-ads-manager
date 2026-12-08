"use client";

import { useEffect, useRef } from "react";

/**
 * A heading whose words fill from faint to ink as it scrolls through the
 * viewport, like ploy.ai's "Launch is the starting line" section. The fill
 * starts when the heading's top reaches 80% of the viewport and ends when its
 * bottom reaches the middle. Each word reads its own `--fill` (0–100%), so a
 * word can be half filled mid-letter. Under reduced motion it renders filled.
 */
export function ScrollFill({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const words = text.split(" ");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll<HTMLElement>("[data-word]"));
    const set = (p: number) =>
      spans.forEach((s, i) => {
        const f = Math.min(1, Math.max(0, p * spans.length - i));
        s.style.setProperty("--fill", `${(f * 100).toFixed(1)}%`);
      });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(1);
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.8; // top at 80% of the viewport
      const end = vh * 0.5 - r.height; // bottom at the middle
      set((start - r.top) / (start - end));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <h2 ref={ref} aria-label={text} className={className}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="scroll-fill-word" data-word>
          {w}
          {i < words.length - 1 && " "}
        </span>
      ))}
    </h2>
  );
}
