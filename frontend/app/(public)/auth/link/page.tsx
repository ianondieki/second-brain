import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/AuthShell";
import { IntlScope } from "@/components/IntlScope";
import { Still } from "@/components/ui/Still";

import { LinkSignIn } from "./LinkSignIn";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("link");
  return { title: t("title"), referrer: "no-referrer" };
}

export default function LinkPage() {
  return (
    <AuthShell>
      <IntlScope namespaces={["link", "fields", "validation", "errors"]}>
        <LinkSignIn art={<Still kind="waiting" seed="sign-in-link" className="mt-4 max-w-72" />} />
      </IntlScope>
    </AuthShell>
  );
}
