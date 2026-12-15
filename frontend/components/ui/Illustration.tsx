import { useId } from "react";

import { cn } from "./cn";

export type IllustrationKind = "empty" | "waiting" | "done" | "guide";

/**
 * The drawings of empty and quiet states (D-52, reworked): small glass-and-colour scenes, drawn with real gradients and
 * highlights in the tokens' colours (bloom, saffron, leaf, a coral), so they follow the night band and dark mode and
 * weigh about 3 KB each, not a photograph's tens. Decorative (`aria-hidden`).
 *
 * - empty: marbles, one an idea each, drop into a glass jar and fill it, then it empties and starts again.
 * - waiting: an hourglass, its sand running down.
 * - done: the jar full, a tick badge on it and a couple of sparks.
 * - guide: a compass whose needle is nudged and swings to rest.
 *
 * Still by default: every movement is CSS in globals.css (`.illus-*`), applied only under
 * `prefers-reduced-motion: no-preference`, so a person who asks for less motion sees each scene at rest and complete
 * (the jar full, the glass half run).
 */
export function Illustration({ kind = "empty", className }: { kind?: IllustrationKind; className?: string }) {
  const id = useId().replace(/:/g, "");
  const common = {
    viewBox: "0 0 240 110",
    "aria-hidden": true,
    focusable: false,
    className: cn("illus block h-auto w-full max-w-60", className),
    "data-illustration": kind,
  } as const;
  if (kind === "waiting") return <Hourglass common={common} id={id} />;
  if (kind === "guide") return <Compass common={common} />;
  return <Jar common={common} id={id} filled={kind === "done"} />;
}

type Common = {
  viewBox: string;
  "aria-hidden": true;
  focusable: false;
  className: string;
  "data-illustration": IllustrationKind;
};

/** The glass edge: a stroke in the soft ink, so it shows on the petal tile, the paper and the night alike. */
const GLASS = "var(--ink-soft)";

const shadow = <ellipse cx="120" cy="101" rx="44" ry="4" fill="var(--ink)" opacity="0.12" />;

// --- The jar ----------------------------------------------------------------------------------------------------

/** Resting places, bottom row first (the order they fall in): hexagonal packing in the jar's 68-wide belly. */
const REST: readonly (readonly [number, number])[] = [
  [97.5, 89.5],
  [112.5, 89.5],
  [127.5, 89.5],
  [142.5, 89.5],
  [105, 76.5],
  [120, 76.5],
  [135, 76.5],
  [97.5, 63.5],
  [112.5, 63.5],
  [127.5, 63.5],
  [142.5, 63.5],
  [105, 50.5],
  [120, 50.5],
  [135, 50.5],
];
export const MARBLE_COUNT = REST.length;

/** Marble colours in turn, each a radial gradient (a lit upper left, the colour, a deep rim). */
const MARBLE_COLOURS = [
  "var(--accent)",
  "var(--flourish)",
  "var(--ok)",
  "var(--illus-coral)",
  "var(--heat-2)",
] as const;

function Jar({ common, id, filled }: { common: Common; id: string; filled: boolean }) {
  return (
    <svg {...common}>
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" style={{ stopColor: "var(--field)", stopOpacity: 0.7 }} />
          <stop offset="0.3" style={{ stopColor: "var(--field)", stopOpacity: 0.12 }} />
          <stop offset="0.75" style={{ stopColor: "var(--field)", stopOpacity: 0.08 }} />
          <stop offset="1" style={{ stopColor: "var(--field)", stopOpacity: 0.5 }} />
        </linearGradient>
        {MARBLE_COLOURS.map((colour, k) => (
          <radialGradient key={k} id={`${id}-m${k}`} cx="0.5" cy="0.5" r="0.62" fx="0.32" fy="0.28">
            <stop offset="0" style={{ stopColor: `color-mix(in oklab, ${colour} 45%, white)` }} />
            <stop offset="0.5" style={{ stopColor: colour }} />
            <stop offset="1" style={{ stopColor: `color-mix(in oklab, ${colour} 62%, #1b1730)` }} />
          </radialGradient>
        ))}
      </defs>
      {shadow}
      {/* The jar: its back wall first, so the marbles sit in it. */}
      <path
        d="M94 15C94 25 84 29 84 46V84C84 95 92 99 104 99H136C148 99 156 95 156 84V46C156 29 146 25 146 15"
        fill={`url(#${id}-glass)`}
        stroke={GLASS}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {REST.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className={filled ? undefined : `illus-marble illus-m${i}`}>
            <circle r="7.5" fill={`url(#${id}-m${i % MARBLE_COLOURS.length})`} />
            <ellipse
              cx="-2.6"
              cy="-3.1"
              rx="2.4"
              ry="1.5"
              fill="#fff"
              opacity="0.8"
              transform="rotate(-35 -2.6 -3.1)"
            />
            <circle cx="2.8" cy="3.2" r="1" fill="#fff" opacity="0.28" />
          </g>
        </g>
      ))}
      {/* The glass in front: the rim, and the light down its sides. */}
      <ellipse cx="120" cy="15" rx="26" ry="4.2" fill="none" stroke={GLASS} strokeWidth="2" />
      <ellipse cx="120" cy="15" rx="22" ry="2.6" fill="none" stroke="var(--field)" strokeWidth="1" opacity="0.7" />
      <path d="M89.5 52V82" stroke="var(--field)" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
      <path d="M89.5 88q1 4 4 6" stroke="var(--field)" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path
        d="M99 24q-7 5-9 15"
        fill="none"
        stroke="var(--field)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path d="M151 56V70" stroke="var(--field)" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
      {filled ? (
        <>
          {/* The tick: a badge on the full jar. */}
          <circle cx="170" cy="36" r="17" fill="var(--accent)" stroke="var(--field)" strokeWidth="3" />
          <path
            d="m162 36.5 6 6 11-12.5"
            fill="none"
            stroke="var(--on-accent)"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="illus-spark"
            d="M196 22h8M200 18v8"
            stroke="var(--flourish)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle className="illus-spark illus-spark-b" cx="68" cy="30" r="3" fill="var(--flourish)" />
          <path
            className="illus-spark illus-spark-c"
            d="M60 62l6 6M66 62l-6 6"
            stroke="var(--ok)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      ) : null}
    </svg>
  );
}

// --- The hourglass ----------------------------------------------------------------------------------------------

function Hourglass({ common, id }: { common: Common; id: string }) {
  const top = "M99 19C99 40 114 46 120 55C126 46 141 40 141 19Z";
  const bottom = "M99 91C99 70 114 64 120 55C126 64 141 70 141 91Z";
  return (
    <svg {...common}>
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" style={{ stopColor: "var(--field)", stopOpacity: 0.75 }} />
          <stop offset="0.35" style={{ stopColor: "var(--field)", stopOpacity: 0.14 }} />
          <stop offset="1" style={{ stopColor: "var(--field)", stopOpacity: 0.5 }} />
        </linearGradient>
        <linearGradient id={`${id}-sand`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--flourish) 80%, white)" }} />
          <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--flourish) 78%, #8a5800)" }} />
        </linearGradient>
        <clipPath id={`${id}-top`}>
          <path d={top} />
        </clipPath>
        <clipPath id={`${id}-bottom`}>
          <path d={bottom} />
        </clipPath>
      </defs>
      {shadow}
      <g clipPath={`url(#${id}-top)`}>
        <path className="illus-sand-top" d="M96 20H144V50L120 54L96 50Z" fill={`url(#${id}-sand)`} />
      </g>
      <g clipPath={`url(#${id}-bottom)`}>
        <path className="illus-sand-bottom" d="M96 92L120 66L144 92Z" fill={`url(#${id}-sand)`} />
      </g>
      <path className="illus-stream" d="M120 54V90" stroke="var(--flourish)" strokeWidth="1.8" strokeLinecap="round" />
      <path d={top} fill={`url(#${id}-glass)`} stroke={GLASS} strokeWidth="2" strokeLinejoin="round" />
      <path d={bottom} fill={`url(#${id}-glass)`} stroke={GLASS} strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M104 26q-1 8 4 13"
        fill="none"
        stroke="var(--field)"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M104 84q-1-6 4-10"
        fill="none"
        stroke="var(--field)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.6"
      />
      <rect x="90" y="11" width="60" height="8" rx="3.5" fill="var(--accent)" />
      <rect x="90" y="91" width="60" height="8" rx="3.5" fill="var(--accent)" />
      <path d="M96 14h20" stroke="var(--on-accent)" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      <path d="M96 94h20" stroke="var(--on-accent)" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

// --- The compass ------------------------------------------------------------------------------------------------

function Compass({ common }: { common: Common }) {
  return (
    <svg {...common}>
      {shadow}
      <circle cx="120" cy="54" r="42" fill="var(--ink)" />
      <circle cx="120" cy="54" r="38" fill="var(--field)" />
      <circle cx="120" cy="54" r="31" fill="none" stroke="var(--line)" strokeWidth="1.5" />
      <path d="M120 18v7M120 83v7M84 54h7M149 54h7" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M94.5 28.5l3 3M145.5 28.5l-3 3M94.5 79.5l3-3M145.5 79.5l-3-3"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <g className="illus-needle">
        <path d="M120 24L127 54H113Z" fill="var(--illus-coral)" />
        <path d="M120 84L127 54H113Z" fill="var(--ink-soft)" />
        <path d="M120 24L116.5 54H120Z" fill="#fff" opacity="0.28" />
      </g>
      <circle cx="120" cy="54" r="4.6" fill="var(--flourish)" stroke="var(--ink)" strokeWidth="1.5" />
      <path
        d="M96 40q4-9 14-12"
        fill="none"
        stroke="var(--field)"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path d="M116 18l4-7 4 7" fill="var(--accent)" />
    </svg>
  );
}
