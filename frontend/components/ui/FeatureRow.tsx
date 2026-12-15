import type { ReactNode } from "react";

import { cn } from "./cn";

export type FeatureIcon = "shield" | "clock" | "compass" | "spark" | "building" | "target";

const PATHS: Readonly<Record<FeatureIcon, ReactNode>> = {
  shield: (
    <>
      <path d="M12 3 5 6v5.5c0 4.2 2.8 7.7 7 9.5 4.2-1.8 7-5.3 7-9.5V6l-7-3Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  spark: (
    <path d="M12 3.5c.6 4.2 2 5.6 6.5 6.5-4.5.9-5.9 2.3-6.5 6.5-.6-4.2-2-5.6-6.5-6.5C10 9.1 11.4 7.7 12 3.5ZM18 16.5c.2 1.3.7 1.8 2 2-1.3.2-1.8.7-2 2-.2-1.3-.7-1.8-2-2 1.3-.2 1.8-.7 2-2Z" />
  ),
  building: (
    <>
      <path d="M5 20.5v-15a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M14 10h4a1 1 0 0 1 1 1v9.5M3.5 20.5h17" />
      <path d="M8.5 8.5h2M8.5 12h2M8.5 15.5h2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
};

export interface FeatureItem {
  icon: FeatureIcon;
  title: string;
  text: string;
}

/**
 * A row of three short points, each an icon in a soft violet disc, a bold heading and one sentence: the pattern of the
 * pasted booking-site banners, kept to what the screen below really does. One raised panel, the points divided by
 * hairlines from 640 px; stacked on a phone. A list: the points are parallel and unordered. Decorative icons.
 */
export function FeatureRow({ items, label, className }: { items: readonly FeatureItem[]; label: string; className?: string }) {
  return (
    <ul
      aria-label={label}
      data-feature-row=""
      className={cn(
        "lit grain grid divide-y divide-line overflow-hidden rounded-panel border border-line bg-field shadow-card",
        "sm:grid-cols-3 sm:divide-x sm:divide-y-0",
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.title} className="flex min-w-0 items-start gap-3.5 p-4 sm:p-5">
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-wash text-accent-strong shadow-[inset_0_1px_0_rgb(255_255_255/0.6)]"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              {PATHS[item.icon]}
            </svg>
          </span>
          <div className="min-w-0">
            <p className="font-sans text-base leading-snug font-semibold text-ink">{item.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
