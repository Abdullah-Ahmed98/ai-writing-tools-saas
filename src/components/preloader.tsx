"use client";

import { useEffect, useState } from "react";

/**
 * First-paint loading screen. It is server-rendered so it covers the page from
 * the very first frame, then fades out once the window has loaded — with a
 * hard safety timer so a slow asset can never trap the user behind it.
 */
export function Preloader() {
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setDone(true);
      setTimeout(() => setGone(true), 450);
    };

    // The page is server-rendered, so the HTML is already there at DOM-ready —
    // no need to wait for every image and font (`load` can take seconds).
    const ready = () => setTimeout(finish, 350);

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", ready, { once: true });
    } else {
      ready();
    }
    // Never hold the page hostage.
    const safety = setTimeout(finish, 1800);
    return () => {
      document.removeEventListener("DOMContentLoaded", ready);
      clearTimeout(safety);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      id="ww-preloader"
      aria-hidden={done}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-[var(--color-canvas)] transition-opacity duration-[400ms] ease-out ${
        done ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span className="ww-spin absolute inset-0 rounded-full border-2 border-[var(--color-border)] border-t-indigo-600" />
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-display text-lg font-bold text-white">
          W
        </span>
      </div>
      <p className="font-display text-sm tracking-wide text-[var(--color-text-muted)]">WriteWell</p>
    </div>
  );
}
