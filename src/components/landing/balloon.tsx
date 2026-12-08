"use client";

import { useEffect, useRef } from "react";

// Ploy's own pink balloon loop, served from Ploy's CDN (decisions.md
// 2026-12-08). Safari gets the HEVC file (it keeps the alpha channel), other
// browsers the WebM. The poster shows while it loads and under reduced motion.
const POSTER = "https://cdn.ploy.ai/d21bf4ad-2458-43ee-9561-54c28ab0e85f/user/f7d53b84-pink-balloon-poster.webp";
const HEVC = "https://ploy.sfo3.cdn.digitaloceanspaces.com/ploy-final/pink-balloon-safari.mov";
const WEBM = "https://cdn.ploy.ai/d21bf4ad-2458-43ee-9561-54c28ab0e85f/user/9fa7aa7e-pink-balloon.webm";

export function Balloon({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Play only while on screen.
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <div aria-hidden className={className}>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="metadata"
        poster={POSTER}
        className="size-full object-contain"
      >
        <source src={HEVC} type='video/mp4; codecs="hvc1"' />
        <source src={WEBM} type="video/webm" />
      </video>
    </div>
  );
}
