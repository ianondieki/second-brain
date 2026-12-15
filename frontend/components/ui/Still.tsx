import { cache } from "react";

import { Picture } from "@/components/landing/Picture";
import { photoWidths } from "@/lib/photos/files";
import { ALL_PHOTOS, photo, type Photo } from "@/lib/photos/photos";

import { cn } from "./cn";
import type { IllustrationKind } from "./Illustration";

type Scene = NonNullable<Photo["scene"]>;

/**
 * Which scenes of people at work suit which state (public/photos index, role "scene"; credited on /credits). A clear
 * page is a plan on a wall or a screen, or a workshop about to start; something under way is a site or a plan being
 * read; done is a team or two parties pleased with the result; a guide is a workshop or a plan explained.
 */
const SCENES: Record<IllustrationKind, readonly Scene[]> = {
  empty: ["plan", "screen", "workshop"],
  waiting: ["site", "plan", "screen"],
  done: ["team", "partner"],
  guide: ["workshop", "plan", "screen"],
};

/** Until a scene exists for a state, a Kenyan townscape (never an animal, never a named organisation's premises). */
const FALLBACK = "nairobi-skyline";

/** A small stable hash (FNV-1a): the same seed always picks the same photograph, so a page does not change on reload. */
function pick(seed: string, count: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193);
  return (h >>> 0) % count;
}

/** The photographs this request's page has already drawn (React's per-request cache): none is drawn twice on a page. */
const shownThisRequest = cache(() => new Set<string>());

/**
 * The photograph for a state, or null when every scene has already been used on the page: one of that state's scenes
 * that the page has not shown, chosen by `seed` (the screen's own address) so the screens differ and a page does not
 * change on reload; failing that, any unused scene; failing that, none (a photograph is never drawn twice on a page).
 */
export function choosePhoto(kind: IllustrationKind, seed: string, used: ReadonlySet<string>): Photo | null {
  const scenes = ALL_PHOTOS.filter((p) => p.role === "scene" && p.scene && !used.has(p.slug));
  if (!ALL_PHOTOS.some((p) => p.role === "scene")) {
    const fallback = photo(FALLBACK);
    return used.has(fallback.slug) ? null : fallback;
  }
  const mine = scenes.filter((p) => SCENES[kind].includes(p.scene!));
  const pool = mine.length ? mine : scenes;
  return pool.length ? pool[pick(`${kind}:${seed}`, pool.length)]! : null;
}

/**
 * A photograph in place of a drawing, for an empty, waiting, finished or guiding state (D-66; P29): clean, as taken (a
 * hairline edge and a soft shadow, no tint over it), a tile by default or filling the half of the band that carries a
 * note (EmptyStateFrame). A server component, because the photograph's files
 * and the request's data-saver wish are read on the server: where the request asks to save data, `Picture` sends none
 * and the night colour fills the same box. Decorative: the sentence beside it says what the state is. Client
 * components and the static screens (offline, not found) keep the drawing (`Illustration`), which needs no request.
 */
export function Still({
  kind = "empty",
  seed,
  fill = false,
  className,
}: {
  kind?: IllustrationKind;
  seed?: string;
  /** Fill the box it sits in (the band's right half from 768 px; a 16:10 strip on a phone) instead of a 16:9 tile. */
  fill?: boolean;
  className?: string;
}) {
  const used = shownThisRequest();
  const shown = choosePhoto(kind, seed ?? kind, used);
  if (!shown) return null;
  used.add(shown.slug);
  // A tile is at most 24 rem wide, so 480 and 800 px do; half a wide screen needs the 1600 px file on a sharp display.
  const widths = fill ? photoWidths(shown) : photoWidths(shown).filter((w) => w <= 800);
  return (
    <figure
      data-still={kind}
      className={cn(
        "still relative isolate w-full overflow-hidden bg-night",
        fill ? "md:absolute md:inset-0" : "max-w-sm rounded-panel shadow-card",
        className,
      )}
    >
      <Picture
        photo={shown}
        widths={widths}
        sizes={fill ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 640px) 24rem, 80vw"}
        className={cn("block w-full object-cover object-[50%_35%]", fill ? "aspect-[16/10] md:aspect-auto md:h-full" : "aspect-[16/9] h-auto")}
      />
    </figure>
  );
}
