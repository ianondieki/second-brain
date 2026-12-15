"use client";

import { useEffect, useRef, useState } from "react";

import { PauseIcon, PlayIcon } from "@/components/icons/lucide";

import { PulseChart, SLICE_FILLS } from "./PulseChart";
import { PulseClock } from "./PulseClock";
import { clockText, FORMS, hands, nairobiTime, slices, type Form, type Hands } from "./pulse-data";

/** How long each chart form but the ring stays before the next turns in. */
export const CYCLE_MS = 5000;
/** The ring is the chart the card rests on: it stays longest, and the turning always comes back to it. */
export const RING_MS = 12_000;
/** A page whose app clock is further than this from the device's is on a simulated clock (the demo's): follow it. */
const SIMULATED_AFTER_MS = 5 * 60_000;

export interface PulseLabels {
  clock: string;
  chartLabel: string;
  forms: Record<Form, string>;
  perWeek: string;
  byKind: string;
  example: string;
  pause: string;
  tableCaption: string;
  weekHeader: string;
  actionsHeader: string;
}

export interface PulseProps {
  weeks: readonly number[];
  weekLabels: readonly string[];
  /** The kinds of action behind the ring, biggest first: the label already says its count ("3 versions registered"). */
  kinds: readonly { label: string; count: number }[];
  /** The figures are an example (the person has no action yet), not their own. */
  example: boolean;
  /** The app clock's instant for this page (the server's `now`): the clock's first reading, and its skew on a demo clock. */
  now: string;
  labels: PulseLabels;
}

interface Face {
  hands: Hands;
  text: string;
}

const face = (instant: number): Face => ({ hands: hands(nairobiTime(instant), 0), text: clockText(instant) });

/**
 * "Your pulse" (REQ-UX-01): an analogue clock on Nairobi time beside a chart of the person's last eight weeks that turns
 * through bars, line, area and a ring every few seconds. One client island, no library: both are drawn SVG (PulseClock,
 * PulseChart). Motion stays optional (WCAG 2.2.2): one button pauses the clock's tick and the turning, picking a form
 * by hand stops the turning for good, and under reduced motion neither starts (the clock then moves once a quarter
 * minute, the chart stays on its first form). Everything it draws is decorative; the figures are in a table.
 */
export function Pulse({ weeks, weekLabels, kinds, example, now, labels }: PulseProps) {
  const [form, setForm] = useState<Form>(FORMS[0]);
  const [paused, setPaused] = useState(false);
  const [chose, setChose] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [clock, setClock] = useState<Face>(() => face(Date.parse(now)));
  const [snap, setSnap] = useState(false);
  const lastSecond = useRef(0);
  const still = paused || reduced;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  // Turn through the forms until the person pauses, chooses one, or asks for less motion.
  useEffect(() => {
    if (still || chose) return;
    const id = window.setTimeout(
      () => setForm((f) => FORMS[(FORMS.indexOf(f) + 1) % FORMS.length]),
      form === FORMS[0] ? RING_MS : CYCLE_MS,
    );
    return () => window.clearTimeout(id);
  }, [still, chose, form]);

  // The clock: the device's time, or the page's app clock when that is a simulated one. It reads the clock afresh at
  // every step (a background tab throttles its timers), and a hand that would have to cross a long way snaps instead.
  useEffect(() => {
    const given = Date.parse(now);
    const skew = Math.abs(given - Date.now()) < SIMULATED_AFTER_MS ? 0 : given - Date.now();
    const instant = () => Date.now() + skew;
    const start = nairobiTime(instant());
    const began = Date.now();
    let frame = 0;
    const step = () => {
      const next = hands(start, (Date.now() - began) / 1000);
      const far = Math.abs(next.second - lastSecond.current) > 18 && lastSecond.current !== 0;
      lastSecond.current = next.second;
      setClock({ hands: next, text: clockText(instant()) });
      if (far) {
        setSnap(true);
        frame = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setSnap(false)));
      }
    };
    step();
    const id = window.setInterval(step, still ? 15_000 : 1000);
    const wake = () => document.visibilityState === "visible" && step();
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearInterval(id);
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [now, still]);

  const total = kinds.reduce((sum, k) => sum + k.count, 0);
  const ring = slices(
    kinds.map((k) => k.count),
    SLICE_FILLS.length,
  );
  const pick = (next: Form) => {
    setForm(next);
    setChose(true);
  };
  const resume = paused || chose;

  return (
    <div className="flex flex-col gap-4" data-pulse="" data-form={form}>
      {example ? <p className="demo-label self-start">{labels.example}</p> : null}
      <div className="grid gap-4 md:grid-cols-[13.5rem_minmax(0,1fr)]">
        {/* Two panels of light glass on the night: the clock, and the chart with its controls. */}
        <div data-clock="" className="pulse-panel flex flex-col items-center justify-center text-center">
          <div className="pulse-face w-40 md:w-full" data-snap={snap || undefined} data-still={still || undefined}>
            <PulseClock hands={clock.hands} />
          </div>
          <p className="mt-4 font-figure text-[2rem] font-semibold leading-none tracking-[-0.01em] text-ink [font-variant-numeric:tabular-nums]">
            <time dateTime={clock.text}>{clock.text}</time>
          </p>
          <p className="mt-1.5 text-sm text-ink-soft">{labels.clock}</p>
        </div>

        <div className="pulse-panel min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label={labels.chartLabel} className="pulse-seg">
              {FORMS.map((f) => (
                <button key={f} type="button" className="pulse-tab" aria-pressed={form === f} onClick={() => pick(f)}>
                  {labels.forms[f]}
                </button>
              ))}
            </div>
            {reduced ? null : (
              <button
                type="button"
                className="tour-pause motion-toggle"
                aria-label={labels.pause}
                aria-pressed={resume}
                title={labels.pause}
                onClick={() => {
                  if (resume) {
                    setPaused(false);
                    setChose(false);
                  } else setPaused(true);
                }}
              >
                {resume ? <PlayIcon /> : <PauseIcon />}
              </button>
            )}
          </div>
          <PulseChart form={form} weeks={weeks} weekLabels={weekLabels} kinds={kinds.map((k) => k.count)} total={total} />
          <div className="mt-3 min-h-[2.25rem] text-sm text-ink-soft">
            {form === "donut" ? (
              <ul aria-label={labels.byKind} className="flex flex-wrap gap-2" data-pulse="legend">
                {kinds
                  .filter((k) => k.count > 0)
                  .slice(0, ring.length)
                  .map((k, i) => (
                    <li key={k.label} className="pulse-chip">
                      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: SLICE_FILLS[i] }} />
                      {k.label}
                    </li>
                  ))}
              </ul>
            ) : (
              <p data-pulse="caption">{labels.perWeek}</p>
            )}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>{labels.tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{labels.weekHeader}</th>
            <th scope="col">{labels.actionsHeader}</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((count, i) => (
            <tr key={weekLabels[i] ?? i}>
              <th scope="row">{weekLabels[i]}</th>
              <td>{count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
