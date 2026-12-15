import { describe, expect, it } from "vitest";

import type { Activity } from "@/components/activity/calendar";

import {
  areaPath,
  bars,
  BASELINE,
  clockText,
  exampleWeekly,
  hands,
  linePath,
  mondayOf,
  nairobiTime,
  niceMax,
  points,
  slices,
  TOP,
  weekly,
} from "./pulse-data";

const activity = (days: [string, number][], to = "2026-10-07"): Activity => ({
  from: "2026-04-13",
  to,
  timezone: "Africa/Nairobi",
  days: days.map(([date, count]) => ({ date, count })),
  kinds: [],
  total: days.reduce((sum, [, count]) => sum + count, 0),
});

describe("weeks", () => {
  it("finds a day's Monday", () => {
    expect(mondayOf("2026-10-07")).toBe("2026-10-05"); // a Wednesday
    expect(mondayOf("2026-10-05")).toBe("2026-10-05");
    expect(mondayOf("2026-10-11")).toBe("2026-10-05"); // the Sunday closes the same week
    expect(mondayOf("2026-10-12")).toBe("2026-10-12");
  });

  it("buckets the days into the last eight Monday weeks, oldest first, empty weeks as 0", () => {
    const { starts, counts } = weekly(
      activity([
        ["2026-10-05", 2],
        ["2026-10-07", 3], // the current week: 5
        ["2026-09-30", 4], // the week of 28 Sep
        ["2026-08-19", 1], // the week of 17 Aug: the first of the eight
        ["2026-08-10", 9], // before the eight: not counted
      ]),
    );
    expect(starts).toHaveLength(8);
    expect(starts[0]).toBe("2026-08-17");
    expect(starts[7]).toBe("2026-10-05");
    expect(counts).toEqual([1, 0, 0, 0, 0, 0, 4, 5]);
  });

  it("gives the example weeks real Mondays, the same eight", () => {
    const example = exampleWeekly("2026-10-07");
    expect(example.starts).toEqual(weekly(activity([])).starts);
    expect(example.counts).toHaveLength(8);
    expect(Math.max(...example.counts)).toBeGreaterThan(0);
  });
});

describe("scale", () => {
  it("rounds the top figure up to a tidy step, never below 4", () => {
    expect(niceMax([0, 0])).toBe(4);
    expect(niceMax([1, 3])).toBe(4);
    expect(niceMax([2, 7])).toBe(8);
    expect(niceMax([9, 10])).toBe(10);
    expect(niceMax([11, 12])).toBe(15);
    expect(niceMax([41, 3])).toBe(50);
  });
});

describe("geometry", () => {
  const counts = [0, 2, 4, 8];

  it("keeps every point inside the plot: the top figure on the top guide, zero on the baseline", () => {
    const pts = points(counts, 8);
    expect(pts[0].y).toBe(BASELINE);
    expect(pts[3].y).toBe(TOP);
    expect(pts.map((p) => p.x)).toEqual([...pts.map((p) => p.x)].sort((a, b) => a - b));
  });

  it("draws one bar per week, taller for more, a hairline for none", () => {
    const rects = bars(counts, 8);
    expect(rects).toHaveLength(4);
    expect(rects[0].height).toBe(1);
    expect(rects[3].height).toBeGreaterThan(rects[2].height);
    for (const r of rects) expect(r.y + r.height).toBeLessThanOrEqual(BASELINE + 0.01);
  });

  it("draws a smooth line that never overshoots the data, and an area closed on the baseline", () => {
    const pts = points([0, 6, 1, 8, 2], 8);
    const d = linePath(pts);
    expect(d.startsWith("M")).toBe(true);
    const ys = [...d.matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(TOP - 0.01);
      expect(y).toBeLessThanOrEqual(BASELINE + 0.01);
    }
    expect(areaPath(pts).endsWith("Z")).toBe(true);
    expect(linePath([])).toBe("");
    expect(areaPath([pts[0]])).toBe("");
  });
});

describe("ring", () => {
  it("shares 100 between the kinds, biggest first, with a gap between", () => {
    const ring = slices([2, 6, 4]);
    expect(ring.map((s) => s.count)).toEqual([6, 4, 2]);
    expect(ring[0].offset).toBe(0);
    expect(ring[1].offset).toBeCloseTo(50, 5);
    const drawn = ring.reduce((sum, s) => sum + s.length, 0);
    expect(drawn).toBeLessThan(100);
    expect(drawn).toBeGreaterThan(95);
  });

  it("folds the smallest kinds into one slice past the limit, and draws nothing for no action", () => {
    const ring = slices([10, 9, 8, 7, 6, 5, 4], 5);
    expect(ring).toHaveLength(5);
    expect(ring[4].count).toBe(6 + 5 + 4);
    expect(slices([0, 0])).toEqual([]);
  });
});

describe("clock", () => {
  // 2026-10-07T07:40:12Z is 10:40:12 in Nairobi (UTC+3, no daylight saving).
  const instant = Date.UTC(2026, 9, 7, 7, 40, 12);

  it("reads Nairobi's time, not the device's", () => {
    expect(nairobiTime(instant)).toEqual({ h: 10, m: 40, s: 12 });
    expect(clockText(instant)).toBe("10:40");
    expect(clockText(Date.UTC(2026, 9, 7, 21, 5, 0))).toBe("00:05"); // midnight is 00, not 24
  });

  it("puts the hands where a clock would", () => {
    expect(hands({ h: 3, m: 0, s: 0 }, 0)).toEqual({ hour: 90, minute: 1080, second: 64800 });
    const half = hands({ h: 12, m: 30, s: 0 }, 0);
    expect(half.hour % 360).toBe(15); // half past twelve: the hour hand is a quarter of the way to one
    expect(half.minute % 360).toBe(180);
  });

  it("only ever turns forward, a whole second at a time", () => {
    const start = { h: 23, m: 59, s: 58 };
    const a = hands(start, 0);
    const b = hands(start, 1.9); // not yet the second second
    const c = hands(start, 2); // midnight: the angles keep growing past 360, never back to 0
    expect(b.second).toBe(a.second + 6);
    expect(c.second).toBe(a.second + 12);
    expect(c.minute).toBeGreaterThan(a.minute);
    expect(c.hour).toBeGreaterThan(a.hour);
  });
});
