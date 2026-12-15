"use client";

import { useEffect } from "react";

/**
 * The light that follows a mouse (globals.css `.lit`, `.shadow-card`): one listener on the document hands the pointer's place inside
 * the card under it to the card's two custom properties, --mx and --my, once per frame. The glow itself is CSS (it fades
 * in on :hover), so a touch screen, a keyboard and a script-less page see no spotlight and lose nothing. Nothing is
 * attached on a device without a fine hovering pointer; reduced motion turns the glow off in CSS.
 */
export function LightPointer() {
  useEffect(() => {
    if (
      typeof window.matchMedia !== "function" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    let frame = 0;
    let card: HTMLElement | null = null;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${Math.round(x - box.left)}px`);
      card.style.setProperty("--my", `${Math.round(y - box.top)}px`);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = event.target instanceof Element ? event.target : null;
      card = target?.closest<HTMLElement>(".lit, .shadow-card") ?? null;
      if (!card) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = window.requestAnimationFrame(paint);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
