"use client";

import { useEffect, useRef, useState } from "react";
import { HERO_SLIDES, HERO_SLIDE_SECONDS } from "@/lib/siteContent";

// Background slideshow for the home page hero: cross-fades, auto-advances, swipe on touch screens,
// arrows + dots, pauses while hovered or when the tab is hidden, and skips images that fail to load.
export default function HeroCarousel() {
  const [ready, setReady] = useState([]); // slides whose image actually loaded, in original order
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const loaded = new Set();
    HERO_SLIDES.forEach((slide, i) => {
      const img = new window.Image();
      img.onload = () => {
        if (cancelled) return;
        loaded.add(i);
        setReady(HERO_SLIDES.filter((_, j) => loaded.has(j)));
      };
      img.src = slide.src;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const count = ready.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, HERO_SLIDE_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const go = (delta) => setIndex((i) => (((i % count) + delta) % count + count) % count);

  // Pause on hover and swipe anywhere on the hero (the headline and buttons sit on top of the photos).
  useEffect(() => {
    const hero = rootRef.current?.parentElement;
    if (!hero || count < 2) return undefined;
    const enter = () => setPaused(true);
    const leave = () => setPaused(false);
    const start = (e) => {
      touchX.current = e.touches[0].clientX;
      setPaused(true);
    };
    const end = (e) => {
      const from = touchX.current;
      touchX.current = null;
      setPaused(false);
      if (from == null) return;
      const dx = e.changedTouches[0].clientX - from;
      if (Math.abs(dx) > 40) setIndex((i) => (((i % count) + (dx < 0 ? 1 : -1)) % count + count) % count);
    };
    hero.addEventListener("mouseenter", enter);
    hero.addEventListener("mouseleave", leave);
    hero.addEventListener("touchstart", start, { passive: true });
    hero.addEventListener("touchend", end);
    return () => {
      hero.removeEventListener("mouseenter", enter);
      hero.removeEventListener("mouseleave", leave);
      hero.removeEventListener("touchstart", start);
      hero.removeEventListener("touchend", end);
    };
  }, [count]);

  if (count === 0) return null; // the hero's own gradient shows until a photo loads

  return (
    <div
      ref={rootRef}
      className="lp-carousel"
      aria-roledescription="carousel"
      aria-label="Photos from the park"
    >
      {ready.map((slide, i) => (
        <div
          key={slide.src}
          className={`lp-slide ${i === current ? "active" : ""}`}
          style={{ backgroundImage: `url("${slide.src}")` }}
          role="img"
          aria-label={slide.alt}
          aria-hidden={i !== current}
        />
      ))}
      <div className="lp-carousel-shade" />
      {count > 1 && (
        <div className="lp-carousel-controls">
          <button type="button" onClick={() => go(-1)} aria-label="Previous photo">‹</button>
          <div className="lp-dots">
            {ready.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                className={i === current ? "on" : ""}
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${count}`}
                aria-current={i === current}
              />
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Next photo">›</button>
        </div>
      )}
    </div>
  );
}
