"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";

import { ClerkOption } from "@/components/auth/ClerkOption";
import type { AfterClerk } from "@/components/auth/ClerkPanel";
import { Form, SubmitButton } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Alert";
import { Button, textLinkClass } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { settle } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import type { ErrorKey } from "@/lib/api/errors";
import { rememberEmail } from "@/lib/auth/session";
import { checkEmail, validateLogin, type LoginValues } from "@/lib/auth/validation";
import { continueToReturnPath } from "@/lib/sign-in-return";

type Busy = "login" | "link" | null;

/**
 * `next`: the page to return to after signing in (checked on the server and again here; lib/return-path.ts).
 * `clerkKey`: the Clerk publishable key when Clerk sign-in is on (REQ-AUTH-03); without it nothing of Clerk is shown.
 */
export function LoginForm({ next, clerkKey }: { next?: string; clerkKey?: string | null }) {
  const t = useTranslations();
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof LoginValues, string>>>({});
  const [serverError, setServerError] = useState<ErrorKey | null>(null);
  const [busy, setBusy] = useState<Busy>(null);

  function set(key: keyof LoginValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function showServerError(key: ErrorKey) {
    setServerError(key);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  async function logIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setServerError(null);
    const invalid = validateLogin(values);
    setErrors({
      email: invalid.email && t(`validation.${invalid.email}`),
      password: invalid.password && t(`validation.${invalid.password}`),
    });
    if (invalid.email || invalid.password) {
      document.getElementById(invalid.email ? "email" : "password")?.focus();
      return;
    }
    setBusy("login");
    const outcome = await settle(
      api.POST("/api/auth/login", { body: { email: values.email.trim(), password: values.password } }),
    );
    if (outcome.ok) {
      await continueToReturnPath(router, outcome.data.mfa_required, next);
      return;
    }
    setBusy(null);
    showServerError(outcome.key);
  }

  async function emailLink() {
    if (busy) return;
    setServerError(null);
    const invalid = checkEmail(values.email, "emailForLink");
    setErrors({ email: invalid && t(`validation.${invalid}`) });
    if (invalid) {
      document.getElementById("email")?.focus();
      return;
    }
    setBusy("link");
    const email = values.email.trim();
    const outcome = await settle(api.POST("/api/auth/magic-link", { body: { email } }));
    if (outcome.ok) {
      rememberEmail(email);
      router.push("/signup/check-email?for=login");
      return;
    }
    setBusy(null);
    showServerError(outcome.key);
  }

  /** Clerk proved who the person is: trade its token for a Bridge session, then say what happens next. */
  async function clerkSignedIn(token: string | null): Promise<AfterClerk> {
    if (!token) return { ok: false, run: () => showServerError("clerk_token_invalid") };
    const outcome = await settle(api.POST("/api/auth/clerk/exchange", { body: { token, intent: "login" } }));
    if (!outcome.ok) {
      const key = outcome.key;
      return { ok: false, run: () => showServerError(key) };
    }
    if (outcome.data.status === "check_email") {
      return { ok: true, run: () => router.push("/signup/check-email?for=login") };
    }
    const mfaRequired = outcome.data.mfa_required;
    return { ok: true, run: () => continueToReturnPath(router, mfaRequired, next) };
  }

  const form = (
    <Form onSubmit={logIn} className="mt-8 flex flex-col gap-6">
      {serverError ? <Alert ref={summaryRef}>{t(`errors.${serverError}`)}</Alert> : null}

      <TextField
        id="email"
        name="email"
        type="email"
        label={t("fields.email")}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={values.email}
        onChange={(event) => set("email", event.target.value)}
        error={errors.email}
      />

      <PasswordField
        id="password"
        name="password"
        label={t("fields.password")}
        autoComplete="current-password"
        value={values.password}
        onChange={(event) => set("password", event.target.value)}
        error={errors.password}
      />

      <div className="flex flex-col items-start gap-2">
        <SubmitButton variant="primary" busy={busy === "login"}>
          {busy === "login" ? t("login.submitting") : t("login.submit")}
        </SubmitButton>
        <Button variant="link" busy={busy === "link"} onClick={emailLink}>
          {busy === "link" ? t("login.magicLinkSending") : t("login.magicLink")}
        </Button>
      </div>

      <p className="pt-4 text-ink">
        {t.rich("login.noAccount", {
          signup: (chunks) => (
            <Link href="/signup" className={textLinkClass}>
              {chunks}
            </Link>
          ),
        })}
      </p>
    </Form>
  );

  if (!clerkKey) return form;
  return (
    <ClerkOption
      publishableKey={clerkKey}
      mode="login"
      onSignedIn={clerkSignedIn}
      labels={{
        or: t("login.clerkOr"),
        open: t("login.clerkOpen"),
        hint: t("login.clerkHint"),
        working: t("login.clerkWorking"),
        back: t("login.clerkBack"),
      }}
    >
      {form}
    </ClerkOption>
  );
}
