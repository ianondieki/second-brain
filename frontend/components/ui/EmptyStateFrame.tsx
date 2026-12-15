import type { ReactNode } from "react";

import { cn } from "./cn";
import { Illustration, type IllustrationKind } from "./Illustration";
import { NoteCard } from "./NoteCard";

/** `data-*` attributes an empty state carries for tests (for example `data-refusal`). */
export type DataAttributes = { [key: `data-${string}`]: string | undefined };

/** The explainer beside a picture (P29): a heading and a few short points about what the screen is for. */
export interface EmptyStateNote {
  title: string;
  paragraphs: readonly string[];
  /** The button that stops the words rolling, and the one that sets them rolling again (WCAG 2.2.2). */
  pauseLabel: string;
  playLabel: string;
}

export interface EmptyStateFrameProps extends DataAttributes {
  sentence: ReactNode;
  /** The one action: a link (EmptyState) or, inside a form step, a button. */
  action: ReactNode;
  /** A hairline above it, as the first thing under a heading (default); off where a line is already there. */
  rule?: boolean;
  /** The drawing above the sentence (D-52); `null` for none (inside a card or a tab strip's first line). */
  illustration?: IllustrationKind | null;
  /** A picture in the drawing's place (P29): a server-rendered `Still` photograph, which this module cannot render itself
   *  (it is imported by client components and by static screens). When set, `illustration` is not drawn. */
  art?: ReactNode;
  /** An explainer beside `art`: a heading and chips that roll upward by themselves (NoteCard); the sentence and the
   *  action then sit under them, on a bloom panel beside the picture. Drawn only with `art`. */
  note?: EmptyStateNote;
  className?: string;
}

/**
 * An empty or closed state's frame: exactly one sentence and one action (docs/spec/07 item 4, AC-UX-5). Its own
 * module without next/link, for client components whose one action is a button; pages use EmptyState.
 */
export function EmptyStateFrame({
  sentence,
  action,
  rule = true,
  illustration = "empty",
  art,
  note,
  className,
  ...data
}: EmptyStateFrameProps) {
  if (art && note) {
    // A band, as on a "for your team" section: a bloom panel on the left (the heading, the points, the sentence, the one
    // action, all in light type: `on-bloom` re-reads the colours for it) and the photograph filling the right half. On a
    // phone the photograph comes first, as a strip, then the panel.
    return (
      <div data-empty-state="" {...data} className={cn("empty-band on-bloom grid overflow-hidden md:grid-cols-2", className)}>
        <div className="flex min-w-0 flex-col items-start gap-4 p-6 md:p-10">
          <NoteCard note={note} />
          <p className="max-w-[60ch] text-ink">{sentence}</p>
          {action}
        </div>
        <div className="relative order-first min-w-0 md:order-last" data-illustration-tile="">
          {art}
        </div>
      </div>
    );
  }
  return (
    <div
      data-empty-state=""
      {...data}
      className={cn("flex flex-col items-start gap-3", rule && "border-t border-line pt-6", className)}
    >
      {art ? (
        <div className="mb-1 w-full" data-illustration-tile="">
          {art}
        </div>
      ) : illustration ? (
        // On a petal tile, so the drawing reads as a picture and an empty page does not read as blank.
        <div className="mb-1 rounded-panel bg-accent-wash grain px-8 py-6" data-illustration-tile="">
          <Illustration kind={illustration} className="max-w-72 text-ink" />
        </div>
      ) : null}
      <p className="max-w-[60ch] text-ink">{sentence}</p>
      {action}
    </div>
  );
}

