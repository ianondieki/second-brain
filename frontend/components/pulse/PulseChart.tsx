import type { CSSProperties } from "react";

import {
  areaPath,
  bars as barsOf,
  BASELINE,
  linePath,
  niceMax,
  PLOT,
  points as pointsOf,
  slices as slicesOf,
  TOP,
  type Form,
  type Slice,
} from "./pulse-data";

/**
 * The ring's fills in order (bloom, saffron, leaf, mid bloom, coral): chosen for the night card they sit on (globals.css
 * .pulse-card), the legend names each, so colour never stands alone.
 */
export const SLICE_FILLS = [
  "var(--accent)",
  "var(--flourish)",
  "var(--ok)",
  "var(--heat-2)",
  "var(--pulse-coral)",
] as const;

/**
 * All four forms in one drawing (240 × 120); `form` is the one showing and the CSS (globals.css .pulse-chart) fades and
 * grows the rest in and out, so turning from one to the next is one motion, not a swap. Decorative: a table holds the
 * same figures for assistive technology. Server-safe (no state).
 */
export function PulseChart({
  form,
  weeks,
  weekLabels,
  kinds,
  total,
}: {
  form: Form;
  weeks: readonly number[];
  weekLabels: readonly string[];
  kinds: readonly number[];
  /** What the ring's centre reads (the sum of the kinds). */
  total: number;
}) {
  const max = niceMax(weeks);
  const pts = pointsOf(weeks, max);
  const barRects = barsOf(weeks, max);
  const line = linePath(pts);
  const ring: Slice[] = slicesOf(kinds, SLICE_FILLS.length);
  const last = pts.length - 1;
  const axis = [0, Math.floor(weeks.length / 2), last];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${PLOT.width} ${PLOT.height}`}
      className="pulse-chart block w-full max-w-[30rem]"
      data-form={form}
    >
      {/* The scale: the baseline and one guide at the top figure (the plots' forms only). */}
      <g className="pulse-scale">
        <line
          x1={PLOT.left}
          x2={PLOT.width - PLOT.right}
          y1={BASELINE}
          y2={BASELINE}
          stroke="var(--ink-soft)"
          strokeWidth="1"
        />
        <line
          x1={PLOT.left}
          x2={PLOT.width - PLOT.right}
          y1={TOP}
          y2={TOP}
          stroke="var(--line)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <text x={PLOT.left} y={TOP - 4} fontSize="9" fill="var(--ink-soft)">
          {max}
        </text>
        {axis.map((i) => (
          <text
            key={i}
            x={pts[i]?.x ?? 0}
            y={BASELINE + 12}
            fontSize="9"
            fill="var(--ink-soft)"
            textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}
          >
            {weekLabels[i]}
          </text>
        ))}
      </g>

      <g className="pulse-g pulse-g-bars">
        {barRects.map((b, i) => (
          <rect
            key={i}
            className="pulse-bar"
            style={{ "--i": i } as CSSProperties}
            x={b.x}
            y={b.y}
            width={b.width}
            height={b.height}
            rx="2.5"
            fill={i === last ? "var(--accent)" : "var(--heat-2)"}
          />
        ))}
      </g>

      <g className="pulse-g pulse-g-line">
        <path
          className="pulse-draw"
          d={line}
          pathLength={1}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            className="pulse-dot"
            style={{ "--i": i } as CSSProperties}
            cx={p.x}
            cy={p.y}
            r={i === last ? 4 : 3}
            fill={i === last ? "var(--flourish)" : "var(--field)"}
            stroke="var(--accent)"
            strokeWidth="2"
          />
        ))}
      </g>

      <g className="pulse-g pulse-g-area">
        <path className="pulse-fill" d={areaPath(pts)} fill="var(--accent)" />
        <path
          className="pulse-draw"
          d={line}
          pathLength={1}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <g className="pulse-g pulse-g-donut">
        <g transform="rotate(-90 120 60)">
          <circle cx="120" cy="60" r="36" fill="none" stroke="var(--paper-deep)" strokeWidth="16" />
          {ring.map((s, i) => (
            <circle
              key={i}
              className="pulse-slice"
              style={{ "--i": i, "--len": s.length } as CSSProperties}
              cx="120"
              cy="60"
              r="36"
              fill="none"
              stroke={SLICE_FILLS[i]}
              strokeWidth="16"
              pathLength={100}
              strokeDashoffset={-s.offset}
            />
          ))}
        </g>
        <text
          x="120"
          y="60"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="22"
          fontWeight="700"
          fill="var(--ink)"
          style={{ fontFamily: "var(--font-figure)" }}
        >
          {total}
        </text>
      </g>
    </svg>
  );
}
