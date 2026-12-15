import type { Activity } from "@/components/activity/calendar";

// "Your pulse" (home, REQ-UX-01): the data behind the chart and the clock's geometry. Pure, so it is tested without a
// browser. The chart shows the person's own last eight weeks of actions (GET /api/me/activity, already read for the
// calendar); a person with none yet sees clearly labelled example figures instead of an empty frame.

export const PULSE_WEEKS = 8;
export const NAIROBI = "Africa/Nairobi";

/** The four forms the chart turns through, in order; the first (the ring) is the one it opens on. */
export const FORMS = ["donut", "bars", "line", "area"] as const;
export type Form = (typeof FORMS)[number];

/** A figure with nothing behind it yet: shown only under an "Example" label, never as the person's own. */
export const EXAMPLE_WEEKS: readonly number[] = [2, 4, 3, 6, 5, 8, 7, 9];
export const EXAMPLE_KINDS: readonly number[] = [9, 6, 4, 3];

const DAY_MS = 86_400_000;
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** The Monday of a calendar day (the activity calendar's weeks start on Monday), as a day string. */
export function mondayOf(day: string): string {
  const time = toTime(day);
  const weekday = (new Date(time).getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
  return new Date(time - weekday * DAY_MS).toISOString().slice(0, 10);
}

export interface Weekly {
  /** Each week's first day (Monday), oldest first, always `weeks` long. */
  starts: string[];
  counts: number[];
}

/** The last `weeks` Monday-to-Sunday weeks ending with the week of `activity.to`, a week with no action counted as 0. */
export function weekly(activity: Activity, weeks = PULSE_WEEKS): Weekly {
  const last = mondayOf(activity.to);
  const starts = Array.from({ length: weeks }, (_, i) =>
    new Date(toTime(last) - (weeks - 1 - i) * 7 * DAY_MS).toISOString().slice(0, 10),
  );
  const counts = starts.map(() => 0);
  for (const { date, count } of activity.days) {
    const index = starts.indexOf(mondayOf(date));
    if (index >= 0) counts[index] += count;
  }
  return { starts, counts };
}

/** The example weeks' Mondays, ending at the week of `to`, so the axis still reads as real dates. */
export function exampleWeekly(to: string, weeks = PULSE_WEEKS): Weekly {
  const { starts } = weekly({ from: to, to, timezone: NAIROBI, days: [], kinds: [], total: 0 }, weeks);
  return { starts, counts: [...EXAMPLE_WEEKS] };
}

// --- Geometry (one 240 × 120 box for the three plots, one 120 × 120 box for the donut) ----------------------------

export const PLOT = { width: 240, height: 120, left: 8, right: 8, top: 14, bottom: 22 } as const;

const innerWidth = PLOT.width - PLOT.left - PLOT.right;
const innerHeight = PLOT.height - PLOT.top - PLOT.bottom;

/** The top of the scale: the busiest week rounded up to a tidy step, never below 4, so a quiet week is not full height. */
export function niceMax(counts: readonly number[]): number {
  const peak = Math.max(0, ...counts);
  if (peak <= 4) return 4;
  const step = peak <= 10 ? 2 : peak <= 40 ? 5 : 10;
  return Math.ceil(peak / step) * step;
}

const x = (i: number, n: number) => PLOT.left + (n === 1 ? innerWidth / 2 : (innerWidth * i) / (n - 1));
const y = (value: number, max: number) => PLOT.top + innerHeight * (1 - value / max);

export interface Point {
  x: number;
  y: number;
}

export function points(counts: readonly number[], max = niceMax(counts)): Point[] {
  return counts.map((value, i) => ({ x: round(x(i, counts.length)), y: round(y(value, max)) }));
}

export interface Bar {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function bars(counts: readonly number[], max = niceMax(counts)): Bar[] {
  const slot = innerWidth / counts.length;
  const width = Math.min(22, slot * 0.62);
  const base = PLOT.top + innerHeight;
  return counts.map((value, i) => {
    // A week with nothing is a hairline on the baseline, so the row still reads as eight weeks.
    const height = Math.max(value > 0 ? 2 : 1, base - y(value, max));
    return {
      x: round(PLOT.left + slot * i + (slot - width) / 2),
      y: round(base - height),
      width: round(width),
      height: round(height),
    };
  });
}

/** A smooth line through the points (a Catmull-Rom spline as cubic Béziers, never above or below the data). */
export function linePath(pts: readonly Point[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0].x} ${pts[0].y}`;
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const lo = Math.min(p1.y, p2.y);
    const hi = Math.max(p1.y, p2.y);
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6, lo, hi);
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6, lo, hi);
    d += ` C${round(p1.x + (p2.x - p0.x) / 6)} ${round(c1y)} ${round(p2.x - (p3.x - p1.x) / 6)} ${round(c2y)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/** The same line closed down to the baseline: the area form's fill. */
export function areaPath(pts: readonly Point[]): string {
  if (pts.length < 2) return "";
  return `${linePath(pts)} L${pts[pts.length - 1].x} ${BASELINE} L${pts[0].x} ${BASELINE} Z`;
}

export const BASELINE = PLOT.top + innerHeight;
export const TOP = PLOT.top;

export interface Slice {
  /** Share of the ring in percent (the circle is drawn with pathLength 100). */
  length: number;
  /** Where it starts, in percent from twelve o'clock. */
  offset: number;
  count: number;
}

/** The ring's slices: the biggest first, the rest of the kinds summed past `max`, a hair gap between them. */
export function slices(counts: readonly number[], max = 5): Slice[] {
  const sorted = counts.filter((c) => c > 0).sort((a, b) => b - a);
  const shown =
    sorted.length > max ? [...sorted.slice(0, max - 1), sorted.slice(max - 1).reduce((a, b) => a + b, 0)] : sorted;
  const total = shown.reduce((a, b) => a + b, 0);
  if (total === 0) return [];
  const gap = shown.length > 1 ? 1.2 : 0;
  let offset = 0;
  return shown.map((count) => {
    const share = (count / total) * 100;
    const slice = { length: round(Math.max(0.5, share - gap)), offset: round(offset), count };
    offset += share;
    return slice;
  });
}

// --- The clock ---------------------------------------------------------------------------------------------------

export interface Hands {
  /** Degrees clockwise from twelve; they only grow, so a hand never spins back across twelve. */
  hour: number;
  minute: number;
  second: number;
}

/** The time in Nairobi at an instant: hours, minutes, seconds. */
export function nairobiTime(instant: number | Date): { h: number; m: number; s: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: NAIROBI,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { h: pick("hour"), m: pick("minute"), s: pick("second") };
}

/** The hands `elapsedSeconds` after a start: smooth hour and minute hands, a second hand that ticks. */
export function hands(start: { h: number; m: number; s: number }, elapsedSeconds: number): Hands {
  const total = start.h * 3600 + start.m * 60 + start.s + Math.floor(elapsedSeconds);
  return { hour: (total / 3600) * 30, minute: (total / 60) * 6, second: total * 6 };
}

/** "14:32", the Nairobi time for a readout. */
export function clockText(instant: number | Date): string {
  const { h, m } = nairobiTime(instant);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}
