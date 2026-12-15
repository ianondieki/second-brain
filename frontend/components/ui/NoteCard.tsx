"use client";

import { useState, type CSSProperties } from "react";

import type { EmptyStateNote } from "./EmptyStateFrame";

/** Characters read per second by the roll: about 13, an unhurried reading pace (a 330-character list takes 25 s). */
const CHARS_PER_SECOND = 13;

/** The tick of a point: a saffron disc with an ink check, the one warm note on the bloom panel. */
function Tick() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="mt-0.5 shrink-0">
      <circle cx="12" cy="12" r="12" fill="var(--flourish)" />
      <path d="m7 12.5 3.2 3.2L17 8.8" fill="none" stroke="var(--on-warm)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The words on the bloom panel beside a photograph (components/ui/EmptyStateFrame.tsx): a bold heading, then short
 * points as soft chips, each behind a saffron tick and set a little off the line of the one above, as on a "for your team"
 * band.
 *
 * The points roll upward, round and round, at a reading pace (globals.css `.note-track`; the list is in the track
 * twice, the second copy hidden from assistive technology, so the loop has no seam). Because it moves by itself for
 * longer than five seconds it can be stopped (WCAG 2.2.2): the button, and also a pointer resting on the list or the
 * keyboard's focus anywhere in it. Under reduced motion nothing rolls: the points stand still and scroll by hand (the
 * region takes the keyboard's focus), and the button is not drawn.
 */
export function NoteCard({ note }: { note: EmptyStateNote }) {
  const [paused, setPaused] = useState(false);
  const seconds = Math.max(18, Math.round(note.paragraphs.join(" ").length / CHARS_PER_SECOND));
  const points = (hidden: boolean) => (
    <ul className="note-copy flex flex-col gap-3" aria-hidden={hidden || undefined}>
      {note.paragraphs.map((paragraph) => (
        <li key={paragraph} className="note-chip flex items-start gap-3">
          <Tick />
          <span>{paragraph}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section data-empty-note="" data-paused={paused ? "" : undefined} className="note-card w-full min-w-0">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-[-0.01em] text-balance text-ink lg:text-3xl">
          {note.title}
        </h3>
        <button
          type="button"
          aria-pressed={paused}
          aria-label={paused ? note.playLabel : note.pauseLabel}
          onClick={() => setPaused((was) => !was)}
          className="note-toggle -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
            {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M4 2h3v12H4zM9 2h3v12H9z" />}
          </svg>
        </button>
      </div>
      <div
        role="region"
        tabIndex={0}
        aria-label={note.title}
        className="note-body mt-4 h-52 overflow-hidden text-base leading-snug text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <div className="note-track" style={{ "--note-seconds": `${seconds}s` } as CSSProperties}>
          {points(false)}
          <div className="note-copy-loop" aria-hidden="true">
            {points(true)}
          </div>
        </div>
      </div>
    </section>
  );
}
