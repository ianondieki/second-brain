import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";

import { DevNav } from "@/components/DevNav";
import { InstallOffer } from "@/components/offline/InstallOffer";
import { OfflineSlot } from "@/components/offline/OfflineSlot";
import { SignedInShell } from "@/components/SignedInShell";
import { Chip } from "@/components/tracker/Chip";
import { stageChip, type Summary } from "@/components/tracker/model";
import { DueClock } from "@/components/tracker/When";
import { standaloneLinkClass } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { AlertIcon, InfoIcon } from "@/components/ui/icons";
import { Callout } from "@/components/ui/Callout";
import { ActivityCalendar } from "@/components/activity/ActivityCalendar";
import { Pulse, type PulseProps } from "@/components/pulse/Pulse";
import { EXAMPLE_KINDS, exampleWeekly, weekly } from "@/components/pulse/pulse-data";
import type { Activity } from "@/components/activity/calendar";
import { Card } from "@/components/ui/Card";
import { ClockTicker } from "@/components/ui/ClockTicker";
import { DeadlineLine } from "@/components/ui/DeadlineClock";
import { Row, RowList } from "@/components/ui/RowList";
import { Section } from "@/components/ui/Section";
import { StatTile } from "@/components/ui/StatTile";
import { ClientStrings } from "@/components/ClientStrings";
import { FirstLoginTour } from "@/components/tour/FirstLoginTour";
import { tourDoneFromCookies } from "@/components/tour/tour-store";
import { tourScenes } from "@/components/tour/TourScenes";
import { clientStrings } from "@/lib/i18n/client-strings";
import { needsMfaSetup, type Me } from "@/lib/auth/routing";
import { publicDemoOn } from "@/lib/public-demo";
import { formatShortDate } from "@/lib/format";

import { RecommendedForYou } from "./discover/RecommendedForYou";
import type { RecommendationsState } from "./discover/recommendations";
import { MotionToggle } from "@/components/landing/MotionToggle";
import { Ticker } from "@/components/landing/Ticker";
import type { PublicActivity } from "@/lib/public/public-data";

import { GreetingBand } from "./GreetingBand";
import { dayPart, homeGroups, homeStats } from "./home";
import { IdeaCard } from "./ideas/IdeaCard";
import { NEW_PATH, type MyProposalItem } from "./ideas/ideas";
import { NeedsYouHero } from "./NeedsYouHero";
import { PeersSection } from "./peers/PeersSection";
import type { QuizCardState } from "./quiz/quiz";
import { QuizCard } from "./quiz/QuizCard";
import type { PeersPage } from "./teams/teams";
import type { Week } from "./week/week";
import { WeekStrip } from "./week/WeekStrip";

/** How many of the engagements not waiting on the developer, and of their ideas, Home shows before "All …". */
const OTHERS_SHOWN = 4;
const IDEAS_SHOWN = 4;
const ENGAGEMENTS_PATH = "/dev/engagements";

/** A read Home draws below the first screen: the value, or the request still under way (it streams in, P25). */
export type Later<T> = T | Promise<T>;

export interface HomeContentProps {
  me: Me;
  engagements: readonly Summary[];
  ideas: readonly MyProposalItem[];
  recommended: Later<RecommendationsState>;
  /** Today's five (REQ-DEV-01): left out when null or not given (the read failed, or a fixture without it). */
  quiz?: Later<QuizCardState>;
  /** This week (REQ-DEV-02): left out when null or not given (the read failed, or a fixture without it). */
  week?: Later<Week | null>;
  /** Peers (REQ-DEV-03): left out when null or not given (the read failed, or a fixture without it). */
  peers?: Later<PeersPage | null>;
  /** The app clock's instant for this page (lib/api/server.ts appNow): the countdowns and the greeting read it. */
  now?: string;
  /** What's happening (P24, GET /api/public/activity): left out when null or not given (the read failed, or empty). */
  activity?: Later<PublicActivity | null>;
  /** Your last 26 weeks (P25, GET /api/me/activity): the person's own counts; left out when null or not given. */
  mine?: Later<Activity | null>;
}

/**
 * Developer Home (docs/spec/07 item 1; D-52, P20, P24): the greeting by the time of day, four stat tiles, what's
 * happening on the platform (a slow strip, "Seeded example" on demo data), then what needs the developer as the page's one
 * raised card each (the deadline as a figure, one way in), "Recommended for you" three across, then the rest as two
 * lists of rows side by side on a wide column (the other engagements, the ideas). "New proposal" is the screen's one
 * primary action. The tiles count what the page already reads: no series exists for them yet, so no sparkline.
 */
export async function HomeContent({
  me,
  engagements,
  ideas,
  recommended,
  quiz = null,
  week = null,
  peers = null,
  now = new Date().toISOString(),
  activity = null,
  mine = null,
}: HomeContentProps) {
  const [t, th, te, tn, locale] = await Promise.all([
    getTranslations("devHome"),
    getTranslations("home"),
    getTranslations("eyebrow"),
    getTranslations("emptyNotes"),
    getLocale(),
  ]);
  const { waiting, others } = homeGroups(engagements);
  const stats = homeStats(engagements, ideas);
  const mfa = me.mfa.enrolled ? "on" : needsMfaSetup(me.mfa) ? "required" : "off";
  const rowHref = (id: string) => `${ENGAGEMENTS_PATH}/${encodeURIComponent(id)}`;
  const due = stats.nextDue;
  const dueWords = due
    ? due.overdue
      ? t("stats.deadlineOverdue")
      : due.business_days_left === 0
        ? t("stats.deadlineToday")
        : t("stats.deadlineMeta", { count: due.business_days_left })
    : undefined;
  const until = due && !due.overdue ? due.due_at : undefined;

  const tourDone = tourDoneFromCookies(await cookies(), "developer");
  return (
    <SignedInShell
      homeHref="/dev"
      nav={<DevNav current="home" />}
      wide
      offline={
        <>
          <OfflineSlot page={(await getTranslations("nav"))("home")} />
          <InstallOffer />
        </>
      }
    >
      <ClientStrings strings={await clientStrings(["tour"])}>
        <FirstLoginTour
          side="developer"
          initialDone={tourDone}
          scenes={tourDone ? undefined : tourScenes("developer")}
        />
      </ClientStrings>
      {/* The greeting on Nairobi at this time of day (P25): the eyebrow, the name, the lead and the one primary action. */}
      <div className="max-w-4xl">
        <GreetingBand part={dayPart(now)}>
          <p className="page-eyebrow text-night-soft" data-eyebrow="">
            {te("devHome", {
              date: new Intl.DateTimeFormat(`${locale}-KE`, {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "Africa/Nairobi",
              }).format(new Date(now)),
            })}
          </p>
          <h1 className="mt-3 text-[2rem] leading-[1.08] text-ink [overflow-wrap:anywhere] sm:text-[2.75rem] sm:leading-[1.04]">
            {th(`greeting.${dayPart(now)}`, { name: me.user.display_name })}
          </h1>
          <p className="lead mt-3 max-w-[44ch] text-[1.0625rem] text-ink-soft sm:text-lg">{t("lead")}</p>
          <div className="mt-6">
            <ButtonLink href={NEW_PATH} variant="primary">
              {t("newProposal")}
            </ButtonLink>
          </div>
        </GreetingBand>
      </div>

      <div className="mt-8 flex max-w-4xl flex-col gap-12 lg:mt-10 lg:gap-14">
        <section aria-label={t("stats.label")} data-home="stats">
          {/* The figures show their real values from the first paint: they drive what to do next (no count-up). */}
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <li>
              <StatTile
                data-stat="ideas"
                label={t("stats.ideas")}
                value={stats.ideas}
                meta={t("stats.ideasMeta", { published: stats.published, drafts: stats.drafts })}
                href="/dev/ideas"
              />
            </li>
            <li>
              <StatTile
                data-stat="engagements"
                label={t("stats.engagements")}
                value={stats.engagements}
                meta={t("stats.engagementsMeta", { count: stats.active })}
                href={ENGAGEMENTS_PATH}
              />
            </li>
            <li>
              <StatTile
                data-stat="needs-you"
                label={t("stats.needsYou")}
                value={waiting.length}
                meta={waiting.length > 0 ? t("stats.needsYouMeta") : undefined}
              />
            </li>
            <li>
              <StatTile
                data-stat="deadline"
                label={t("stats.deadline")}
                value={stats.nextDue ? formatShortDate(locale, stats.nextDue.due_on) : t("stats.deadlineNone")}
                // The time left in days, hours and minutes (P23-3) when the API gives the instant, the business days
                // then in the tile's title; otherwise the business days as the meta line.
                meta={
                  until ? (
                    <DeadlineLine
                      until={until}
                      now={now}
                      labelWhenPast={t("stats.deadlineOverdue")}
                      mine={stats.nextDueMine}
                    />
                  ) : (
                    dueWords
                  )
                }
                title={until ? dueWords : undefined}
                href={stats.nextDueId ? rowHref(stats.nextDueId) : undefined}
              />
            </li>
          </ul>
        </section>

        {/* Two-step sign-in: a notice only while it is off (the status needs no section of its own when it is on). Not in
            the public demo (REQ-FND-04), where setting it up is switched off for the shared personas. */}
        {mfa !== "on" && !publicDemoOn() ? (
          <Callout
            tone={mfa === "required" ? "error" : "info"}
            icon={
              mfa === "required" ? (
                <AlertIcon className="mt-0.5 size-5 shrink-0 text-error" />
              ) : (
                <InfoIcon className="mt-0.5 size-5 shrink-0 text-accent" />
              )
            }
            data-home="security"
          >
            <p>{mfa === "required" ? th("mfaRequired") : th("mfaOff")}</p>
            <Link href="/settings/security" className={standaloneLinkClass}>
              {th("setUp")}
            </Link>
          </Callout>
        ) : null}

        {engagements.length === 0 ? (
          <EmptyState
            sentence={t("empty")}
            action={t("emptyAction")}
            href="/dev/ideas"
            note={{ title: tn("homeEngagements.title"), paragraphs: [tn("homeEngagements.p1"), tn("homeEngagements.p2"), tn("homeEngagements.p3")], pauseLabel: tn("pause"), playLabel: tn("play") }}
          />
        ) : null}

        {waiting.length > 0 ? (
          <Section title={t("needsYou")} headingId="home-needs-you" data-home="needs-you">
            <ul className="flex flex-col gap-4">
              {waiting.map((item) => (
                <li key={item.id}>
                  <NeedsYouHero item={item} href={rowHref(item.id)} action={t("openTracker")} now={now} />
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* Below them (P25): streamed in once their reads answer, so the greeting, the tiles and what needs the developer
            flush first. Nothing follows the boundary, so what arrives moves nothing already painted. */}
        <Suspense fallback={null}>
          <HomeBelow
            ideas={ideas}
            others={others}
            now={now}
            reads={{ recommended, quiz, week, peers, activity, mine }}
          />
        </Suspense>
      </div>
    </SignedInShell>
  );
}

/** The example kinds shown (under the "Example" label) while a person has no action of their own to chart. */
const EXAMPLE_KIND_NAMES = ["version_registered", "proposal_published", "message_sent", "engagement_step"] as const;

function pulseFigures(
  mine: Activity,
  locale: string,
  kindLabel: (kind: Activity["kinds"][number]["kind"], count: number) => string,
): Pick<PulseProps, "weeks" | "weekLabels" | "kinds" | "example"> {
  const example = mine.total === 0;
  const series = example ? exampleWeekly(mine.to) : weekly(mine);
  const kinds = example
    ? EXAMPLE_KIND_NAMES.map((kind, i) => ({ label: kindLabel(kind, EXAMPLE_KINDS[i]), count: EXAMPLE_KINDS[i] }))
    : mine.kinds
        .filter((k) => k.count > 0)
        .sort((a, b) => b.count - a.count)
        .map((k) => ({ label: kindLabel(k.kind, k.count), count: k.count }));
  return { weeks: series.counts, weekLabels: series.starts.map((day) => formatShortDate(locale, day)), kinds, example };
}

/**
 * Home below what needs the developer: What's happening, the activity calendar, today's five, the week, peers, the
 * recommendations, then the other engagements and the ideas. Its reads start with the tiles' two (the page starts them
 * all at once), and it renders once they have all answered, in one piece and in this order.
 */
async function HomeBelow({
  ideas,
  others,
  now,
  reads,
}: {
  ideas: readonly MyProposalItem[];
  others: readonly Summary[];
  /** The page's app-clock instant, for the other engagements' live clocks (P26). */
  now: string;
  reads: Required<Pick<HomeContentProps, "recommended" | "quiz" | "week" | "peers" | "activity" | "mine">>;
}) {
  const [t, tr, ta, tc, locale, recommended, quiz, week, peers, activity, mine] = await Promise.all([
    getTranslations("devHome"),
    getTranslations("tracker"),
    getTranslations("landing.activity"),
    getTranslations("activity"),
    getLocale(),
    reads.recommended,
    reads.quiz,
    reads.week,
    reads.peers,
    reads.activity,
    reads.mine,
  ]);
  // The pulse card's figures: the person's last eight weeks and their kinds of action; example figures (labelled) while
  // they have no action yet.
  const pulse = mine ? pulseFigures(mine, locale, (kind, count) => tc(`kind.${kind}`, { count })) : null;
  const rowHref = (id: string) => `${ENGAGEMENTS_PATH}/${encodeURIComponent(id)}`;
  return (
    <>
      {/* What's happening (P24): the public activity feed under the tiles, labelled when it is the demo seed's. */}
      {activity ? (
        <Section title={ta("title")} headingId="home-activity" data-home="activity" data-motion="">
          <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
            {activity.seeded ? <p className="demo-label">{ta("seeded")}</p> : <span />}
            <span className="max-sm:hidden">
              <MotionToggle label={ta("pause")} />
            </span>
          </div>
          <Ticker activity={activity} variant="strip" />
        </Section>
      ) : null}

      {/* Your pulse: the Nairobi clock and the chart of the last eight weeks that turns through four forms; the person's
          own counts (labelled example figures while they have no action yet), left out when the read did not answer. */}
      {pulse ? (
        <Section title={t("pulse.title")} headingId="home-pulse" data-home="pulse">
          {/* A pure white card (D-67 reworked at the owner's request): the chart and the clock sit on it in bloom,
              saffron and leaf. */}
          <Card variant="bare" className="pulse-card lit border border-line shadow-card">
            <Pulse
              {...pulse}
              now={now}
              labels={{
                clock: t("pulse.clock"),
                chartLabel: t("pulse.chartLabel"),
                forms: {
                  bars: t("pulse.form.bars"),
                  line: t("pulse.form.line"),
                  area: t("pulse.form.area"),
                  donut: t("pulse.form.donut"),
                },
                perWeek: t("pulse.perWeek"),
                byKind: t("pulse.byKind"),
                example: t("pulse.example"),
                pause: t("pulse.pause"),
                tableCaption: t("pulse.tableCaption"),
                weekHeader: t("pulse.weekHeader"),
                actionsHeader: t("pulse.actionsHeader"),
              }}
            />
          </Card>
        </Section>
      ) : null}

      {/* Your last 26 weeks (P25): the person's own actions by day; left out when the read did not answer. */}
      {mine ? (
        <Section title={tc("title", { weeks: 26 })} headingId="home-calendar" data-home="calendar">
          <Card variant="flat">
            <ActivityCalendar activity={mine} />
          </Card>
        </Section>
      ) : null}

      <QuizCard state={quiz} />

      <WeekStrip week={week} />

      <PeersSection peers={peers} />

      <RecommendedForYou state={recommended} />

      {others.length > 0 || ideas.length > 0 ? (
        // Two lists of rows: side by side from 1024 px when both are there, one column (or the full width) otherwise.
        <div className="grid gap-12 lg:auto-cols-fr lg:grid-flow-col lg:gap-10">
          {others.length > 0 ? (
            <Section
              title={t("others")}
              headingId="home-others"
              data-home="others"
              link={{ href: ENGAGEMENTS_PATH, label: t("allEngagements") }}
            >
              <RowList>
                {others.slice(0, OTHERS_SHOWN).map((item) => (
                  <Row
                    key={item.id}
                    data-engagement={item.id}
                    href={rowHref(item.id)}
                    title={item.proposal_title}
                    meta={tr("withOrg", { org: item.org_name })}
                    badges={[
                      <Chip key="stage" kind={stageChip(item)}>
                        {item.stage_label}
                      </Chip>,
                    ]}
                  >
                    {/* The live clock while the stage's window is open (P26), the words otherwise. */}
                    <DueClock item={item} mine="developer" now={now} className="mt-1" />
                  </Row>
                ))}
              </RowList>
            </Section>
          ) : null}

          {ideas.length > 0 ? (
            <Section
              title={t("ideasTitle")}
              headingId="home-ideas"
              data-home="ideas"
              link={{ href: "/dev/ideas", label: t("allIdeas") }}
            >
              <RowList>
                {ideas.slice(0, IDEAS_SHOWN).map((item) => (
                  <IdeaCard key={item.id} item={item} headingLevel={3} />
                ))}
              </RowList>
            </Section>
          ) : null}
        </div>
      ) : null}

      {/* The page's clocks (Needs you above, the other engagements here) tick from one script, after them all. */}
      <ClockTicker />
    </>
  );
}
