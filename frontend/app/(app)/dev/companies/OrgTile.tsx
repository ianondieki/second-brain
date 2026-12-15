import Link from "next/link";
import { useTranslations } from "next-intl";

import { Avatar } from "@/components/ui/Avatar";
import { cardLinkClass } from "@/components/ui/Card";
import { ClockIcon } from "@/components/ui/icons";
import { LinkPending } from "@/components/ui/LinkPending";
import { NicheBand } from "@/components/ui/NicheBand";
import { placePhotos } from "@/lib/photos/niche";

import type { CardBand } from "./bands";
import { orgHref, type DirectoryFilters, type OrgCard } from "./filters";
import { VerificationBadge } from "./VerificationBadge";

export interface OrgTileProps {
  org: OrgCard;
  filters?: DirectoryFilters;
  /** The niche of the section the card sits in: the band's photograph when the organisation lists none of its own. */
  groupNiche?: string | null;
  /** The band its section chose (bands.ts sectionBands: its county's own photographs in turn, the crop cycling). */
  band?: CardBand;
  /** One of the first cards on the page: its band is the page's largest picture, fetched at once (P26-C). */
  eager?: boolean;
}

/**
 * One organisation in the directory as a card (P26): the photograph of its place (its HQ county's, else its niche's
 * unless that shows a named organisation's premises, else the lattice; decorative, the county is named in the meta
 * line), its monogram on the band's edge (initials in the display face, never a logo: docs/spec/04 principle 4), its
 * name in Fraunces as the card's one link, the org type and county, the verification badge verbatim as the card's one
 * chip (docs/spec/07 item 2), and the response record when the API sends one (E2 with enough history). A horizontal
 * card, as the booking sites draw one: the photograph left (a strip above on a phone), the words right, and an outline
 * "View profile" button as the call to act (the name stays the card's one link).
 */
export function OrgTile({ org, filters = {}, groupNiche, band, eager = false }: OrgTileProps) {
  const t = useTranslations("companies");
  const kinds = useTranslations("orgKind");
  const kind = kinds(org.kind);
  const titleId = `org-${org.id}-name`;
  // Its section's choice; on its own, the first photograph of its place.
  const photo = band
    ? band.photo
    : (placePhotos({ county: org.county?.code, niche: org.niches[0]?.slug ?? groupNiche })[0]?.slug ?? null);
  return (
    <li className="min-w-0">
      <article
        data-org={org.slug}
        aria-labelledby={titleId}
        className={
          "group lit relative grid min-w-0 overflow-hidden rounded-panel border border-line bg-field shadow-card sm:grid-cols-[11.5rem_minmax(0,1fr)] " +
          "transition-[border-color,box-shadow,transform,--spot-a] duration-(--motion-fast) hover:-translate-y-0.5 hover:border-accent-line hover:shadow-overlay motion-reduce:transform-none " +
          "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent"
        }
      >
        {/* The photograph of its place fills the left (a strip on a phone); the seal sits on its lower edge. A scrim of
            the bloom colour rises from the foot, so the seal reads on any photograph. */}
        <div className="relative h-28 min-w-0 sm:h-auto sm:min-h-full after:pointer-events-none after:absolute after:inset-0 after:bg-linear-to-t after:from-[rgb(40_24_110/0.5)] after:to-transparent after:to-65%">
          <NicheBand photo={photo} position={band?.position} eager={eager} className="absolute inset-0 h-full! rounded-none" />
          {/* Before the link in the document, so the link's cover stays above it: a click on the seal opens the page. */}
          <Avatar name={org.name} kind="org" size="lg" className="absolute bottom-3 left-4 z-[1] font-display ring-4 ring-field" />
        </div>
        <div className="flex min-w-0 flex-col p-5">
          <h3
            id={titleId}
            className="font-display text-[1.375rem] leading-[1.18] font-[580] [overflow-wrap:anywhere] text-ink"
          >
            <Link href={orgHref(org.id, filters)} className={cardLinkClass}>
              {org.name}
              <LinkPending className="absolute top-2 left-1/2 -translate-x-1/2" />
            </Link>
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            {org.county ? t("meta", { kind, county: org.county.name }) : kind}
          </p>
          <p className="mt-3">
            <VerificationBadge badge={org.badge} />
          </p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4">
            {org.responsiveness ? (
              <p data-response="" className="flex min-w-0 flex-1 items-start gap-2 text-sm text-ink-soft">
                <ClockIcon className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">{org.responsiveness.text}</span>
              </p>
            ) : (
              <span />
            )}
            {/* The card's link is its name; this is the card's call to act, drawn as an outline button (not a link). */}
            <span
              aria-hidden="true"
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full border border-accent-line px-5 text-sm font-semibold text-accent-strong transition-colors duration-(--motion-fast) group-hover:bg-accent-wash"
            >
              {t("viewProfile")}
            </span>
          </div>
        </div>
      </article>
    </li>
  );
}
