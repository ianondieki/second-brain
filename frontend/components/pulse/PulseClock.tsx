import type { Hands } from "./pulse-data";

const CENTRE = 60;

/**
 * The analogue face (drawn, decorative: the time is written beside it): twelve hour marks, sixty minute ticks, hour and
 * minute hands in ink, a saffron second hand that ticks once a second. Angles only ever grow, so no hand spins back across
 * twelve; the CSS (globals.css .pulse-hand) eases each one and drops the second hand when the person pauses or asks
 * for reduced motion.
 */
export function PulseClock({ hands }: { hands: Hands }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 120"
      className="pulse-clock block w-full"
      data-pulse-face=""
    >
      <circle cx={CENTRE} cy={CENTRE} r="57" fill="var(--field)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx={CENTRE} cy={CENTRE} r="50" fill="none" stroke="var(--accent-line)" strokeWidth="1" />
      {Array.from({ length: 60 }, (_, i) => {
        const hour = i % 5 === 0;
        return (
          <line
            key={i}
            x1={CENTRE}
            y1={hour ? 8 : 9.5}
            x2={CENTRE}
            y2={hour ? 15 : 12}
            transform={`rotate(${i * 6} ${CENTRE} ${CENTRE})`}
            stroke={hour ? "var(--ink)" : "var(--ink-soft)"}
            strokeWidth={hour ? 2 : 0.75}
            strokeLinecap="round"
          />
        );
      })}
      {(
        [
          ["12", 60, 29],
          ["3", 91, 60],
          ["6", 60, 91],
          ["9", 29, 60],
        ] as const
      ).map(([label, x, y]) => (
        <text
          key={label}
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="9"
          fontWeight="600"
          fill="var(--ink-soft)"
          style={{ fontFamily: "var(--font-figure)" }}
        >
          {label}
        </text>
      ))}
      <g className="pulse-hand" style={{ transform: `rotate(${hands.hour}deg)` }}>
        <line
          x1={CENTRE}
          y1={CENTRE + 5}
          x2={CENTRE}
          y2={CENTRE - 26}
          stroke="var(--ink)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <g className="pulse-hand" style={{ transform: `rotate(${hands.minute}deg)` }}>
        <line
          x1={CENTRE}
          y1={CENTRE + 6}
          x2={CENTRE}
          y2={CENTRE - 40}
          stroke="var(--ink)"
          strokeWidth="2.75"
          strokeLinecap="round"
        />
      </g>
      <g className="pulse-hand pulse-second" style={{ transform: `rotate(${hands.second}deg)` }}>
        <line
          x1={CENTRE}
          y1={CENTRE + 12}
          x2={CENTRE}
          y2={CENTRE - 44}
          stroke="var(--flourish)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx={CENTRE} cy={CENTRE - 36} r="2.6" fill="var(--flourish)" />
      </g>
      <circle cx={CENTRE} cy={CENTRE} r="4" fill="var(--accent)" stroke="var(--field)" strokeWidth="1.5" />
    </svg>
  );
}
