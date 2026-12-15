"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";

import { ClerkOption } from "@/components/auth/ClerkOption";
import type { AfterClerk } from "@/components/auth/ClerkPanel";
import { Form, SubmitButton } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Alert";
import { Button, textLinkClass } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { PasswordField } from "@/components/ui/PasswordField";
import { RadioGroup } from "@/components/ui/RadioGroup";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { settle } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { fieldForError, type ErrorKey } from "@/lib/api/errors";
import { consentDecisions, signupConsents, type ShownConsents, type SignupConsent } from "@/lib/auth/consents";
import type { paths } from "@/lib/api/schema";
import { continueAfterSignIn, rememberEmail } from "@/lib/auth/session";
import {
  ORG_KINDS,
  SIGNUP_FIELDS,
  validateSignup,
  type OrgKind,
  type SignupField,
  type SignupSide,
  type SignupValues,
} from "@/lib/auth/validation";

/** Where focus goes for each field when it is the first one with an error. */
const FOCUS_ID: Record<SignupField, string> = {
  side: "side-developer",
  displayName: "display-name",
  email: "email",
  password: "password",
  orgName: "org-name",
  orgKind: "org-kind",
  terms: "terms",
};

const SERVER_FIELD: Partial<Record<string, SignupField>> = {
  email: "email",
  password: "password",
  terms: "terms",
  orgName: "orgName",
};

/**
 * Signup. The optional consents are the server's exact wording from GET /api/consents (English is the recorded
 * source of truth), sent back with their version; if the wording could not be loaded the form offers a retry and
 * does not submit. With `invitation` (REQ-TEN-02: sign-up from an organisation's invitation link) the account is an
 * organisation member's to be: no developer/organisation choice and no organisation details; the request says side
 * "org" with the link's token, and the person joins by accepting once their address is confirmed.
 */
export function SignupForm({
  initialConsents,
  invitation,
  clerkKey,
}: {
  initialConsents: ShownConsents | null;
  invitation?: { token: string; org: string };
  /** The Clerk publishable key when Clerk sign-up is on (REQ-AUTH-03; never for an invitation). */
  clerkKey?: string | null;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [values, setValues] = useState<SignupValues>({
    side: invitation ? "org" : null,
    displayName: "",
    email: "",
    password: "",
    orgName: "",
    orgKind: "",
    terms: false,
  });
  const [shown, setShown] = useState<ShownConsents | null>(initialConsents);
  const [loadingConsents, setLoadingConsents] = useState(false);
  const [ticked, setTicked] = useState<Partial<Record<SignupConsent, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [serverError, setServerError] = useState<ErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [invitationGone, setInvitationGone] = useState(false);

  function set<K extends keyof SignupValues>(key: K, value: SignupValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  /** Fetches the current consent wording again; every box starts unticked because the wording may have changed. */
  async function reloadConsents(): Promise<boolean> {
    setLoadingConsents(true);
    const outcome = await settle(api.GET("/api/consents"));
    setLoadingConsents(false);
    if (!outcome.ok) return false;
    setShown(signupConsents(outcome.data));
    setTicked({});
    return true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setServerError(null);

    // An invitee gives no organisation details: checked as a side without them.
    const invalid = validateSignup(invitation ? { ...values, side: "developer" } : values);
    const messages: Partial<Record<SignupField, string>> = {};
    for (const field of SIGNUP_FIELDS) {
      const key = invalid[field];
      if (key) messages[field] = t(`validation.${key}`);
    }
    setErrors(messages);
    const first = SIGNUP_FIELDS.find((field) => messages[field]);
    if (first) {
      document.getElementById(FOCUS_ID[first])?.focus();
      return;
    }
    if (!shown) {
      document.getElementById("consents-retry")?.focus();
      return;
    }

    setBusy(true);
    const side = values.side as SignupSide;
    const outcome = await settle(
      api.POST("/api/auth/signup", {
        body: {
          side,
          display_name: values.displayName.trim(),
          email: values.email.trim(),
          password: values.password,
          org:
            side === "org" && !invitation ? { legal_name: values.orgName.trim(), kind: values.orgKind as OrgKind } : null,
          ...(invitation ? { invitation: invitation.token } : {}),
          consents: consentDecisions(shown, ticked),
          consents_version: shown.version,
          locale,
          accept_terms: values.terms,
        },
      }),
    );
    if (outcome.ok) {
      rememberEmail(values.email);
      router.push("/signup/check-email");
      return;
    }
    setBusy(false);
    // An invitee's link closed meanwhile (the API answers as for missing organisation details): say that instead.
    if (invitation && outcome.key === "org_details_required") {
      setServerError(null);
      setInvitationGone(true);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setServerError(outcome.key);
    // Stale or missing wording: show the current text (unticked) so the person decides again; if it cannot be
    // loaded, offer the retry instead.
    const staleConsents = outcome.key === "consent_text_changed" || outcome.key === "consents_version_required";
    if (staleConsents && !(await reloadConsents())) setShown(null);
    const errorField = fieldForError(outcome.key);
    const field = errorField ? SERVER_FIELD[errorField] : undefined;
    if (field) setErrors((current) => ({ ...current, [field]: t(`errors.${outcome.key}`) }));
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  /**
   * Before Clerk opens: the account type, organisation details and terms (the address, name and password come from
   * Clerk). The choices are kept for this tab, so a provider sign-in that leaves the site still has them on return.
   */
  function clerkBeforeOpen(): boolean {
    setServerError(null);
    const invalid = validateSignup(values);
    const messages: Partial<Record<SignupField, string>> = {};
    for (const field of CLERK_FIELDS) {
      const key = invalid[field];
      if (key) messages[field] = t(`validation.${key}`);
    }
    setErrors(messages);
    const first = CLERK_FIELDS.find((field) => messages[field]);
    if (first) {
      document.getElementById(FOCUS_ID[first])?.focus();
      return false;
    }
    if (!shown) {
      document.getElementById("consents-retry")?.focus();
      return false;
    }
    const side = values.side as SignupSide;
    keepClerkChoices({
      side,
      org: side === "org" ? { legal_name: values.orgName.trim(), kind: values.orgKind as OrgKind } : null,
      consents: consentDecisions(shown, ticked),
      consents_version: shown.version,
      locale: locale === "sw" ? "sw" : "en",
      accept_terms: values.terms,
    });
    return true;
  }

  /** Clerk proved who the person is: create (or sign in to) the account with the kept choices. */
  async function clerkSignedIn(token: string | null): Promise<AfterClerk> {
    const choices = keptClerkChoices();
    if (!token) return { ok: false, run: () => showSummary("clerk_token_invalid") };
    if (!choices) return { ok: false, run: () => showSummary("terms_not_accepted") };
    const outcome = await settle(
      api.POST("/api/auth/clerk/exchange", { body: { token, intent: "signup", signup: choices } }),
    );
    if (!outcome.ok) {
      const key = outcome.key;
      return { ok: false, run: () => showSummary(key) };
    }
    keepClerkChoices(null);
    if (outcome.data.status === "check_email") return { ok: true, run: () => router.push("/signup/check-email") };
    const mfaRequired = outcome.data.mfa_required;
    return { ok: true, run: () => continueAfterSignIn(router, mfaRequired) };
  }

  function showSummary(key: ErrorKey) {
    setServerError(key);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  const form = (
    <Form onSubmit={submit} className="mt-8 flex flex-col gap-6">
      {serverError ? <Alert ref={summaryRef}>{t(`errors.${serverError}`)}</Alert> : null}
      {invitationGone ? <Alert ref={summaryRef}>{t("signup.invitationGone")}</Alert> : null}

      {invitation ? (
        <p className="text-ink" data-signup-invitation="">
          {t("signup.invitationLead", { org: invitation.org })}
        </p>
      ) : (
        <RadioGroup<SignupSide>
          id="side"
          name="side"
          legend={t("signup.sideLegend")}
          value={values.side}
          onChange={(side) => set("side", side)}
          error={errors.side}
          options={[
            { value: "developer", label: t("signup.sideDeveloper"), hint: t("signup.sideDeveloperHint") },
            { value: "org", label: t("signup.sideOrg"), hint: t("signup.sideOrgHint") },
          ]}
        />
      )}

      <TextField
        id="display-name"
        name="display_name"
        label={t("signup.displayName")}
        hint={t("signup.displayNameHint")}
        autoComplete="name"
        maxLength={120}
        value={values.displayName}
        onChange={(event) => set("displayName", event.target.value)}
        error={errors.displayName}
      />

      <TextField
        id="email"
        name="email"
        type="email"
        label={t("fields.email")}
        autoComplete="email"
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
        hint={t("signup.passwordHint")}
        autoComplete="new-password"
        maxLength={128}
        value={values.password}
        onChange={(event) => set("password", event.target.value)}
        error={errors.password}
      />

      {values.side === "org" && !invitation ? (
        <>
          <TextField
            id="org-name"
            name="org_name"
            label={t("signup.orgName")}
            hint={t("signup.orgNameHint")}
            autoComplete="organization"
            maxLength={200}
            value={values.orgName}
            onChange={(event) => set("orgName", event.target.value)}
            error={errors.orgName}
          />
          <SelectField
            id="org-kind"
            name="org_kind"
            label={t("signup.orgKind")}
            value={values.orgKind}
            onChange={(event) => set("orgKind", event.target.value as OrgKind | "")}
            error={errors.orgKind}
          >
            <option value="" disabled>
              {t("signup.orgKindPlaceholder")}
            </option>
            {ORG_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`orgKind.${kind}`)}
              </option>
            ))}
          </SelectField>
        </>
      ) : null}

      {/* Groups are set apart by space, not rules (the hairline belongs to lists: p16-design-system.md). */}
      {/* The optional choices in a quiet well, apart from what the account needs. */}
      <div className="rounded-panel bg-paper p-4 sm:p-5">
        <fieldset aria-describedby="consents-hint" className="flex flex-col">
          <legend className="font-medium text-ink">{t("signup.consentsLegend")}</legend>
          <p id="consents-hint" className="mt-1 mb-1 text-sm text-ink-soft">
            {t("signup.consentsHint")}
          </p>
          {shown ? (
            shown.items.map(({ purpose, text }) => (
              <Checkbox
                key={purpose}
                id={`consent-${purpose}`}
                name={`consent_${purpose}`}
                label={text}
                checked={ticked[purpose] === true}
                onChange={(event) => setTicked((current) => ({ ...current, [purpose]: event.target.checked }))}
              />
            ))
          ) : (
            <div className="mt-2 flex flex-col items-start gap-3">
              <Alert>{t("signup.consentsFailed")}</Alert>
              <Button id="consents-retry" variant="secondary" busy={loadingConsents} onClick={reloadConsents}>
                {loadingConsents ? t("signup.consentsRetrying") : t("signup.consentsRetry")}
              </Button>
            </div>
          )}
        </fieldset>
      </div>

      <div className="pt-2">
        <Checkbox
          id="terms"
          name="accept_terms"
          checked={values.terms}
          onChange={(event) => set("terms", event.target.checked)}
          error={errors.terms}
          label={t.rich("signup.terms", {
            terms: (chunks) => (
              <Link href="/legal/terms" target="_blank" rel="noopener" className={textLinkClass}>
                {chunks}
              </Link>
            ),
            hint: (chunks) => <span className="sr-only">{chunks}</span>,
          })}
        />
      </div>

      <div className="flex flex-col items-start gap-4">
        <SubmitButton variant="primary" busy={busy}>
          {busy ? t("signup.submitting") : t("signup.submit")}
        </SubmitButton>
        <p className="text-ink">
          {t.rich("signup.haveAccount", {
            login: (chunks) => (
              <Link href="/login" className={textLinkClass}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      </div>
    </Form>
  );

  if (!clerkKey || invitation) return form;
  return (
    <ClerkOption
      publishableKey={clerkKey}
      mode="signup"
      beforeOpen={clerkBeforeOpen}
      onSignedIn={clerkSignedIn}
      labels={{
        or: t("signup.clerkOr"),
        open: t("signup.clerkOpen"),
        hint: t("signup.clerkHint"),
        working: t("signup.clerkWorking"),
        back: t("signup.clerkBack"),
      }}
    >
      {form}
    </ClerkOption>
  );
}

/** The fields Clerk sign-up still needs from this form (Clerk supplies the address, name and password). */
const CLERK_FIELDS: readonly SignupField[] = ["side", "orgName", "orgKind", "terms"];
const CLERK_CHOICES_KEY = "bridge.clerk.signup";

type ClerkSignupChoices = NonNullable<
  paths["/api/auth/clerk/exchange"]["post"]["requestBody"]["content"]["application/json"]["signup"]
>;

function keepClerkChoices(choices: ClerkSignupChoices | null): void {
  try {
    if (choices) window.sessionStorage.setItem(CLERK_CHOICES_KEY, JSON.stringify(choices));
    else window.sessionStorage.removeItem(CLERK_CHOICES_KEY);
  } catch {
    // No storage (private mode): the in-page path still works; a provider round trip asks for the terms again.
  }
}

function keptClerkChoices(): ClerkSignupChoices | null {
  try {
    const raw = window.sessionStorage.getItem(CLERK_CHOICES_KEY);
    return raw ? (JSON.parse(raw) as ClerkSignupChoices) : null;
  } catch {
    return null;
  }
}
