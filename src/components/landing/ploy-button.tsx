"use client";

import { useRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";

// Ploy's "Build your first page" button from ploy.ai (decisions.md
// 2026-12-08), rebuilt on the Web Animations API instead of GSAP. Same sizes,
// colours, timings and spring curves as ploy.ai's get-started-button:
// - hover/focus: the button springs to 105% x 108% and its background to
//   103.5% x 106.5%; each letter in turn squashes, tilts and flashes one of
//   four Ploy colours (17 ms apart);
// - press: it dips to 95.5%; click: a short squash-and-stretch wobble.

const HOVER_COLORS = ["#FFB8FC", "#C3DBFF", "#FFFA64", "#D1F48C"];

// GSAP's eases as CSS linear() curves, so WAAPI can run them. Browsers
// without linear() (Safari before 17.2) would throw on it, so they get ease-out.
function toLinear(ease: (t: number) => number, steps = 48) {
  if (typeof CSS !== "undefined" && !CSS.supports("transition-timing-function", "linear(0, 1)")) return "ease-out";
  const points = Array.from({ length: steps + 1 }, (_, i) => ease(i / steps).toFixed(4));
  return `linear(${points.join(", ")})`;
}
// GSAP elastic.out(1, period).
const elasticOut = (period: number) => (t: number) =>
  t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin(((t - period / 4) * 2 * Math.PI) / period) + 1;
const EASE = {
  power2Out: toLinear((t) => 1 - (1 - t) ** 3),
  power2In: toLinear((t) => t ** 3),
  elastic05: toLinear(elasticOut(0.5)),
  elastic04: toLinear(elasticOut(0.4), 64),
};
// ploy.ai's press-and-release spring for `transform`.
const PRESS_TRANSITION =
  "transform .45s linear(0,0.5737 7.6%,0.8382 11.87%,0.9463 14.19%,1.0292 16.54%,1.0886 18.97%,1.1258 21.53%,1.137 22.97%,1.1424 24.48%,1.1423 26.1%,1.1366 27.86%,1.1165 31.01%,1.0507 38.62%,1.0219 42.57%,0.9995 46.99%,0.9872 51.63%,0.9842 58.77%,1.0011 81.26%,1)";

// Line height 1 comes last: a text size would otherwise reset it.
const SIZES = {
  default: "p-[16px_24px] text-sm leading-none max-lg:p-[16px_22px] max-[540px]:p-[16px_20px]",
  lg: "p-[20px_34px] text-lg leading-none max-lg:p-[18px_30px] max-[540px]:p-[16px_24px] max-[540px]:text-base max-[540px]:leading-none",
};

type Props = Omit<ComponentProps<"button">, "children"> & {
  text: string;
  /** Shown before the text, e.g. a spinner. */
  leading?: ReactNode;
  size?: keyof typeof SIZES;
};

export function PloyButton({ text, leading, size = "default", className, onClick, ...props }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const bgRef = useRef<HTMLSpanElement>(null);
  const scaleAnim = useRef<Animation | null>(null);
  const charAnims = useRef<Animation[]>([]);
  const lastColor = useRef<string | null>(null);

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Animate `scale` from wherever it is now, like a GSAP tween.
  function scaleTo(keyframes: Keyframe[], duration: number) {
    const el = ref.current;
    if (!el) return;
    if (scaleAnim.current) {
      scaleAnim.current.commitStyles();
      scaleAnim.current.cancel();
    }
    const from = getComputedStyle(el).scale;
    scaleAnim.current = el.animate([{ scale: from === "none" ? "1 1" : from, ...keyframes[0] }, ...keyframes.slice(1)], {
      duration,
      fill: "forwards",
    });
  }

  function enter() {
    if (reducedMotion()) return;
    if (bgRef.current) bgRef.current.style.scale = "1.035 1.065";
    scaleTo([{ easing: EASE.elastic05 }, { scale: "1.05 1.08" }], 500);

    // One colour per hover, never the same twice running.
    const choices = HOVER_COLORS.filter((c) => c !== lastColor.current);
    const color = choices[Math.floor(Math.random() * choices.length)];
    lastColor.current = color;

    const onLime = document.documentElement.classList.contains("dark") && !ref.current?.closest(".light");
    charAnims.current.forEach((a) => a.cancel());
    const chars = ref.current?.querySelectorAll<HTMLElement>("[data-button-char]") ?? [];
    charAnims.current = Array.from(chars).flatMap((char, i) => [
      char.animate(
        [
          { transform: "none", easing: EASE.power2In },
          { transform: "rotate(20deg) scaleY(0.25)", offset: 0.2, easing: EASE.elastic04 },
          { transform: "none" },
        ],
        { duration: 700, delay: i * 17 },
      ),
      // The colours are made for the black button; on dark's lime one they would vanish.
      ...(onLime ? [] : [char.animate([{ color }, { color }], { duration: 420, delay: i * 17 })]),
    ]);
  }

  function leave() {
    if (bgRef.current) bgRef.current.style.scale = "";
    if (reducedMotion()) return;
    scaleTo([{ easing: EASE.power2Out }, { scale: "1 1" }], 400);
  }

  function release() {
    if (ref.current) ref.current.style.transform = "";
  }

  return (
    <button
      ref={ref}
      aria-label={text}
      className={cn(
        "relative flex max-w-full cursor-pointer items-center justify-center gap-[6px] overflow-hidden rounded-full border-none bg-[#212121] font-semibold tracking-[-0.01em] text-white dark:bg-primary dark:text-primary-foreground outline-none [-webkit-tap-highlight-color:transparent] focus-visible:shadow-[0_0_0_3px_rgba(255,255,255,0.6),0_0_0_5px_rgba(33,33,33,0.3)] disabled:cursor-default",
        SIZES[size],
        className,
      )}
      style={{ transition: PRESS_TRANSITION }}
      onPointerEnter={enter}
      onPointerLeave={() => {
        release();
        leave();
      }}
      onFocus={enter}
      onBlur={leave}
      onPointerDown={() => {
        if (ref.current && !reducedMotion()) ref.current.style.transform = "scaleX(0.955) scaleY(0.954)";
      }}
      onPointerUp={release}
      onClick={(e) => {
        if (!reducedMotion()) {
          scaleTo(
            [
              { easing: EASE.power2Out },
              { scale: "1.12 1.15", offset: 0.15 / 0.65, easing: EASE.power2In },
              { scale: "0.95 0.93", offset: 0.3 / 0.65, easing: EASE.power2Out },
              { scale: "1.04 1.05", offset: 0.45 / 0.65, easing: EASE.elastic05 },
              { scale: "1 1" },
            ],
            650,
          );
        }
        onClick?.(e);
      }}
      {...props}
    >
      <span
        ref={bgRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] bg-inherit [transition:scale_.75s_cubic-bezier(.32,.72,0,1)]"
      />
      <span aria-hidden className="relative z-[1] flex min-w-0 flex-wrap items-center justify-center gap-[6px] text-center">
        {leading}
        <span className="flex flex-wrap justify-center">
          {text.split(" ").map((word, w, words) => (
            <span key={w} className="inline-flex whitespace-nowrap">
              {Array.from(w < words.length - 1 ? `${word} ` : word).map((ch, i) => (
                <span
                  key={i}
                  data-button-char
                  className={cn("inline-block origin-bottom-left", ch === " " && "w-[0.3em] min-w-[0.3em] shrink-0")}
                >
                  {ch === " " ? " " : ch}
                </span>
              ))}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}
