import { useId } from "react";

import { cn } from "@/components/ui/cn";

/**
 * The Wazo mark (D-55, reworked at the owner's request): a lit bloom octagon (a lighter violet at the top, the bloom colour
 * below, a hairline of light on its upper edge) and a "W" made of two strokes that meet at the middle peak: the left
 * "V" in white, the right "V" in saffron. Two sides, one bridge: developer and company, joined (wazo: an idea). Colours
 * come from the tokens, so dark mode redraws it. Decorative wherever the wordmark or a text label is beside it.
 */
/** An octagon with softened corners (the stroke rounds them), inset so the whole mark fits the 32 px box. */
const OCTAGON = "10.6,2.6 21.4,2.6 29.4,10.6 29.4,21.4 21.4,29.4 10.6,29.4 2.6,21.4 2.6,10.6";

export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}-tile`} x1="6" y1="1" x2="26" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--accent) 72%, #ffffff)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--accent)" }} />
          <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--accent) 80%, #000000)" }} />
        </linearGradient>
      </defs>
      <polygon points={OCTAGON} fill={`url(#${id}-tile)`} stroke={`url(#${id}-tile)`} strokeWidth="3" strokeLinejoin="round" />
      <polygon points={OCTAGON} fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="0.8" strokeLinejoin="round" />
      <g fill="none" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.75 9 11.75 23 16 12.5" stroke="var(--on-accent)" />
        <path d="M16 12.5 20.25 23 25.25 9" stroke="var(--flourish)" />
      </g>
    </svg>
  );
}

/**
 * The mark and the name "Wazo" in Fraunces, the display face the headings already load, heavy and tight, so the name
 * and the mark read as one lockup: the product's signature on every top bar, sheet and email.
 */
/** `size` is the name's scale; the mark beside it is a third larger, so it catches the eye first. */
export function Wordmark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} data-wordmark="">
      <LogoMark size={Math.round(size * 1.3)} />
      <span className="font-display leading-none font-[720] tracking-[-0.03em] text-ink" style={{ fontSize: size * 0.98 }}>
        Wazo
      </span>
    </span>
  );
}
