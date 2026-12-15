import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { DevNav } from "@/components/DevNav";
import { SignedInShell } from "@/components/SignedInShell";
import { FeatureRow } from "@/components/ui/FeatureRow";
import { PageHero } from "@/components/ui/PageHero";
import { requireMe } from "@/lib/api/server";
import { homeFor } from "@/lib/auth/routing";

import { browseDirectory, directoryOptions } from "./directory";
import { DirectoryFilters } from "./DirectoryFilters";
import { DirectoryResults } from "./DirectoryResults";
import { countOrgs, parseFilters } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("companies");
  return { title: t("pageTitle") };
}

/**
 * Developer › Companies (REQ-DIR-01, F1): the directory by niche with name search and niche, org type and county
 * filters, from GET /api/directory/orgs, rendered on the server. Developers only; others go to their own home.
 */
export default async function CompaniesPage({ searchParams }: PageProps<"/dev/companies">) {
  const me = await requireMe();
  const home = homeFor(me.side);
  if (home !== "/dev") redirect(home);
  const [t, te, tf] = await Promise.all([
    getTranslations("companies"),
    getTranslations("eyebrow"),
    getTranslations("featureRows.companies"),
  ]);
  const filters = parseFilters(await searchParams);
  const [browse, { niches, filterOptions }] = await Promise.all([browseDirectory(filters), directoryOptions()]);
  const hasResults = browse.kind === "page" && countOrgs(browse.page) > 0;

  return (
    <SignedInShell homeHref={home} nav={<DevNav current="companies" />} wide>
      <div className="max-w-4xl">
        <PageHero eyebrow={te("companies")} title={t("title")} lead={t("lead")} />
      </div>
      <FeatureRow
        className="mb-6 max-w-4xl"
        label={tf("label")}
        items={[
          { icon: "shield", title: tf("a.title"), text: tf("a.text") },
          { icon: "clock", title: tf("b.title"), text: tf("b.text") },
          { icon: "building", title: tf("c.title"), text: tf("c.text") },
        ]}
      />
      {/* The search and its filters as one control surface, as on Discover. */}
      <div className="max-w-4xl rounded-panel border border-line bg-field p-4 sm:p-5">
        <DirectoryFilters filters={filters} niches={niches} options={filterOptions} showClear={hasResults} />
      </div>
      <div className="mt-10 max-w-4xl lg:mt-12">
        {browse.kind === "page" ? (
          <DirectoryResults kind="page" page={browse.page} filters={filters} />
        ) : (
          <DirectoryResults kind="staleCursor" filters={filters} />
        )}
      </div>
    </SignedInShell>
  );
}
