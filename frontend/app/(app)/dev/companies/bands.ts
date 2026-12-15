import type { BandPosition } from "@/components/ui/NicheBand";
import { ALL_PHOTOS, type Photo } from "@/lib/photos/photos";

import type { OrgCard } from "./filters";

/** What a card's band shows: the photograph by its slug (null: the lattice) and the crop. */
export interface CardBand {
  photo: string | null;
  position: BandPosition;
}

/** Three crops, cycling card by card, so a photograph that recurs in a list never reads as a wallpaper tile. */
const CROPS: readonly BandPosition[] = ["top", "center", "bottom"];

type Scene = NonNullable<Photo["scene"]>;

/**
 * The work each kind of organisation's card shows, most fitting first: people at work in the place such an
 * organisation is (a lecture hall, a counter, a network room, a service desk), never its landscape and never a named
 * organisation's premises. A scene that was never added is skipped; the rest still fill the card.
 */
const SCENES_BY_KIND: Readonly<Record<string, readonly Scene[]>> = {
  university_tvet: ["campus", "workshop", "team", "plan"],
  school: ["campus", "workshop", "team", "plan"],
  sacco_mfi: ["finance", "partner", "team", "workshop"],
  sme: ["finance", "partner", "team", "plan"],
  company: ["tech", "screen", "site", "plan"],
  county_govt: ["service", "site", "workshop", "partner"],
  national_govt: ["service", "workshop", "site", "partner"],
  ngo_pbo: ["service", "team", "workshop", "partner"],
  development_partner: ["partner", "workshop", "service", "team"],
};
const DEFAULT_SCENES: readonly Scene[] = ["team", "workshop", "partner", "plan", "screen", "site"];

/** Only photographs sharp enough for a 12 rem-wide column at 2x: the owner-supplied low-resolution scenes stay out. */
const MIN_WIDTH = 1000;

function poolFor(kind: string): readonly Photo[] {
  const scenes = SCENES_BY_KIND[kind] ?? DEFAULT_SCENES;
  const sharp = ALL_PHOTOS.filter((p) => p.role === "scene" && p.scene && p.width >= MIN_WIDTH && !p.institution);
  // The scenes in their order of fit, each scene's photographs in the index's order.
  return scenes.flatMap((scene) => sharp.filter((p) => p.scene === scene));
}

/**
 * The bands of one niche section's cards, in order (P26, reworked): each card shows people at work in the kind of place
 * its organisation is (SCENES_BY_KIND), never the county's landscape. `start` is how many cards the page already drew
 * above this section, so the photographs keep turning from one section to the next and neighbours differ. Every photograph
 * is a stock scene of no one in particular, so it never reads as another organisation's own premises. The crop cycles
 * by position whatever the file. Deterministic and server-side: no script.
 */
export function sectionBands(orgs: readonly OrgCard[], _sectionNiche?: string | null, start = 0): CardBand[] {
  return orgs.map((org, index) => {
    const position = CROPS[(start + index) % CROPS.length]!;
    const pool = poolFor(org.kind);
    return { photo: pool.length > 0 ? pool[(start + index) % pool.length]!.slug : null, position };
  });
}
