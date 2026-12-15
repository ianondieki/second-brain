"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/Alert";
import { Illustration } from "@/components/ui/Illustration";
import { Button, textLinkClass } from "@/components/ui/Button";
import { settle } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import type { ErrorKey } from "@/lib/api/errors";
import { useFollowSignIn } from "@/lib/auth/follow-sign-in";
import { LINK_MINUTES } from "@/lib/auth/routing";
import { continueAfterSignIn, useRememberedEmail } from "@/lib/auth/session";

export type CheckEmailKind = "signup" | "login";

/** One sentence and one action: send the same kind of link again to the address we just used. */
/**
 * `art` is the page's photograph (a server-rendered `Still`: this module is a client component and cannot read the
 * request's data-saver wish); without it the drawing stands in.
 */
export function CheckEmail({ kind, art }: { kind: CheckEmailKind; art?: ReactNode }) {
  const t = useTranslations("checkEmail");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const email = useRememberedEmail();
  // The link may open in another tab of this browser: this tab then moves on to the signed-in home by itself.
  useFollowSignIn(() => void continueAfterSignIn(router, false));
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<ErrorKey | null>(null);

  async function resend() {
    if (!email) return;
    setState("sending");
    setError(null);
    const body = { email };
    const outcome = await settle(
      kind === "login"
        ? api.POST("/api/auth/magic-link", { body })
        : api.POST("/api/auth/verify-email/resend", { body }),
    );
    if (outcome.ok) {
      setState("sent");
    } else {
      setState("idle");
      setError(outcome.key);
    }
  }

  const bold = (chunks: ReactNode) => <b className="font-semibold text-ink [overflow-wrap:anywhere]">{chunks}</b>;

  return (
    <>
      {art ?? <Illustration kind="waiting" className="mt-4 max-w-48 text-ink" />}
      <p className="mt-2 max-w-[62ch] text-ink-soft">
        {email ? t.rich(kind, { email, minutes: LINK_MINUTES, b: bold }) : t("noEmail", { minutes: LINK_MINUTES })}
      </p>
      <p className="mt-4 max-w-[62ch] text-sm text-ink-soft">{t("sameBrowser")}</p>
      <div className="mt-8 flex flex-col items-start gap-4">
        {state === "sent" ? <Alert tone="ok">{t("resent")}</Alert> : null}
        {error ? <Alert>{tErrors(error)}</Alert> : null}
        {email ? (
          <Button variant="secondary" busy={state === "sending"} onClick={resend}>
            {state === "sending" ? t("resending") : t("resend")}
          </Button>
        ) : (
          <Link href="/login" className={textLinkClass}>
            {t("backToLogin")}
          </Link>
        )}
      </div>
    </>
  );
}
