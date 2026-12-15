import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CYCLE_MS, Pulse, RING_MS, type PulseProps } from "./Pulse";

// Your pulse: the Nairobi clock and the chart that turns through bars, line, area and a ring. Motion is optional
// (WCAG 2.2.2): a pause button, a form chosen by hand stops the turning, and reduced motion starts neither.

const LABELS: PulseProps["labels"] = {
  clock: "Nairobi time",
  chartLabel: "Chart view",
  forms: { bars: "Bars", line: "Line", area: "Area", donut: "Ring" },
  perWeek: "Your actions per week",
  byKind: "Your actions by kind",
  example: "Example figures. Yours appear as you work.",
  pause: "Pause the motion",
  tableCaption: "Actions per week",
  weekHeader: "Week starting",
  actionsHeader: "Actions",
};

const BASE: PulseProps = {
  weeks: [1, 0, 3, 2, 5, 4, 6, 8],
  weekLabels: ["17 Aug", "24 Aug", "31 Aug", "7 Sep", "14 Sep", "21 Sep", "28 Sep", "5 Oct"],
  kinds: [
    { label: "9 versions registered", count: 9 },
    { label: "4 messages", count: 4 },
  ],
  example: false,
  now: "2026-10-07T07:40:12Z",
  labels: LABELS,
};

function reduced(on: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: on && query.includes("reduce"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

const chart = () => document.querySelector<SVGElement>(".pulse-chart")!.getAttribute("data-form");
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-10-07T07:40:12Z") });
  reduced(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the chart", () => {
  it("opens on the ring and turns through bars, line and area, then back to the ring", () => {
    render(<Pulse {...BASE} />);
    expect(chart()).toBe("donut");
    // The ring is what the card rests on: it stays longest, and the turning comes back to it.
    let wait = RING_MS;
    for (const next of ["bars", "line", "area", "donut"]) {
      act(() => {
        vi.advanceTimersByTime(wait);
      });
      expect(chart()).toBe(next);
      wait = CYCLE_MS;
    }
  });

  it("names the form showing as pressed, and a form chosen by hand stays", () => {
    render(<Pulse {...BASE} />);
    expect(button("Ring").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Area"));
    expect(chart()).toBe("area");
    expect(button("Area").getAttribute("aria-pressed")).toBe("true");
    act(() => {
      vi.advanceTimersByTime(CYCLE_MS * 3);
    });
    expect(chart()).toBe("area"); // the person's choice ends the turning
  });

  it("stops turning when paused and turns again when played", () => {
    render(<Pulse {...BASE} />);
    const toggle = button("Pause the motion");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    act(() => {
      vi.advanceTimersByTime(CYCLE_MS * 2);
    });
    expect(chart()).toBe("donut");
    fireEvent.click(toggle);
    act(() => {
      vi.advanceTimersByTime(RING_MS);
    });
    expect(chart()).toBe("bars");
  });

  it("playing again after a form was chosen brings the turning back", () => {
    render(<Pulse {...BASE} />);
    fireEvent.click(button("Line"));
    fireEvent.click(button("Pause the motion")); // it reads as "play" now
    act(() => {
      vi.advanceTimersByTime(CYCLE_MS);
    });
    expect(chart()).toBe("area");
  });

  it("holds the same figures in a table for assistive technology, the chart itself hidden", () => {
    render(<Pulse {...BASE} />);
    expect(document.querySelector(".pulse-chart")!.getAttribute("aria-hidden")).toBe("true");
    const table = screen.getByRole("table", { name: "Actions per week" });
    expect(table.querySelectorAll("tbody tr")).toHaveLength(8);
    expect(table.textContent).toContain("5 Oct");
  });

  it("labels example figures, and only those", () => {
    const { rerender } = render(<Pulse {...BASE} />);
    expect(screen.queryByText(LABELS.example)).toBeNull();
    rerender(<Pulse {...BASE} example />);
    expect(screen.getByText(LABELS.example)).toBeTruthy();
  });

  it("names each kind of action beside the ring", () => {
    render(<Pulse {...BASE} />);
    const legend = screen.getByRole("list", { name: "Your actions by kind" });
    expect(legend.textContent).toContain("9 versions registered");
    expect(legend.textContent).toContain("4 messages");
  });
});

describe("the clock", () => {
  it("reads Nairobi's time and ticks the second hand once a second", () => {
    render(<Pulse {...BASE} />);
    expect(screen.getByText("10:40")).toBeTruthy(); // 07:40 UTC
    const second = () => document.querySelector<SVGGElement>(".pulse-second")!.style.transform;
    const before = second();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(second()).not.toBe(before);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByText("10:41")).toBeTruthy();
  });

  it("is decorative: the face is hidden, the time is read from the text", () => {
    render(<Pulse {...BASE} />);
    expect(document.querySelector("[data-pulse-face]")!.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("Nairobi time")).toBeTruthy();
    expect(document.querySelector("time")!.getAttribute("datetime")).toBe("10:40");
  });

  it("follows the page's clock when it is a simulated one (the demo's), months from the device's", () => {
    render(<Pulse {...BASE} now="2026-03-02T09:15:00Z" />);
    expect(screen.getByText("12:15")).toBeTruthy();
  });

  it("hides the second hand while paused", () => {
    render(<Pulse {...BASE} />);
    fireEvent.click(button("Pause the motion"));
    expect(document.querySelector(".pulse-face")!.hasAttribute("data-still")).toBe(true);
  });
});

describe("reduced motion", () => {
  it("does not turn, shows no pause button (nothing to pause) and keeps the forms choosable", () => {
    reduced(true);
    render(<Pulse {...BASE} />);
    expect(screen.queryByRole("button", { name: "Pause the motion" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(CYCLE_MS * 2);
    });
    expect(chart()).toBe("donut");
    fireEvent.click(button("Bars"));
    expect(chart()).toBe("bars");
    expect(document.querySelector(".pulse-face")!.hasAttribute("data-still")).toBe(true);
  });
});
