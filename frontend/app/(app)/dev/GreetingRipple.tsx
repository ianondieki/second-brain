"use client";

import { useState } from "react";

import { PauseIcon, PlayIcon } from "@/components/icons/lucide";

/**
 * The pause control for the greeting band's rings (WCAG 2.2.2: motion that goes on for more than five seconds can be
 * stopped). It sets `data-paused` on the band, which stops the rings in globals.css; the rings are decorative. Hidden
 * under reduced motion (`.motion-toggle`), where they do not move at all.
 */
export function GreetingRipple({ label }: { label: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <button
      type="button"
      className="tour-pause motion-toggle greeting-pause"
      aria-label={label}
      aria-pressed={paused}
      title={label}
      onClick={(event) => {
        const next = !paused;
        setPaused(next);
        event.currentTarget.closest(".greeting-band")?.toggleAttribute("data-paused", next);
      }}
    >
      {paused ? <PlayIcon /> : <PauseIcon />}
    </button>
  );
}
