# REQ-AUTH-03: Clerk sign-in and sign-up, bridged into Bridge sessions

Requested by the human on 2026-12-11 ("write the Clerk migration plan … critic it … implement"). Clerk is a new
vendor; the human's request is the approval, recorded as D-74 in `DECISIONS-NEEDED.md` with the data-protection
follow-up. R16 (accounts, login). Owner: main session; `security-reviewer` PASS required (auth/).

## 1. Goal and non-goals

Goal: people can sign up and sign in through Clerk's hosted components (email code, social providers, whatever the
Clerk instance enables) on `/login` and `/signup`, and land in the same Bridge account, session, MFA and tenancy rules
as every other sign-in method.

Non-goals (kept out to avoid breakage):

- No replacement of Bridge sessions. Every API route keeps `bridge.auth.deps` (Postgres session cookie, CSRF
  double-submit, `bind_tenant`, MFA pending, ADR-002 step-up, Tier-2 consent by session id). Clerk tokens are never
  accepted by any route except the one exchange endpoint.
- No change to password, magic-link, TOTP, GitHub/Google OAuth, the public demo or invitations.
- No database migration (no new `auth_provider` enum value, no new table).
- No `clerkMiddleware`, no change to `frontend/proxy.ts`, no server-side Clerk calls in Next.js.
- No user import into Clerk (existing accounts match by verified address, below).

## 2. Design: Clerk proves identity once, Bridge issues the session

```
Browser (/login or /signup)                   Bridge API                              Clerk
  <SignIn>/<SignUp> (Clerk UI, lazy chunk)  ─────────────────────────────────────────>  session (Clerk)
  getToken()  (60 s session JWT)
  POST /api/auth/clerk/exchange {token,…}  ─>  verify RS256 JWT with JWKS  ──────────────>  /.well-known/jwks.json
     (CSRF header, anon binding)               iss, azp, exp/nbf, sub, one use
                                               GET /v1/users/{sub} (secret key) ─────────>  primary email + status
                                               decide (rules §3) → sessions.create
  <── Set-Cookie bridge_session + csrf ─────  SessionResponse {user, mfa_required}
  clerk.signOut()  (Clerk session dropped; Bridge session is the only one)
  continueToReturnPath(…) → /auth/mfa or home
```

Why this shape: the backend stays the single authority (spec 08 "Auth: backend-owned"), logout keeps working (Bridge
logout revokes the only session that matters; Clerk's is already gone), and if Clerk is down or unconfigured, every
existing method still works.

## 3. Account rules (mirror REQ-AUTH-02 rules 2 and 3, no identity row)

1. Token invalid, expired, wrong issuer or party, replayed → `401 clerk_token_invalid`.
2. Clerk has no verified primary email for the user → `422 clerk_email_unverified` (never matched, never created:
   account pre-hijacking).
3. Bridge account with that address exists:
   - suspended or deleted → `403 clerk_failed`;
   - address not verified in Bridge → the owner is emailed a link (`request_magic_link`); answer `200 {"status": "check_email"}` (no session);
   - else sign in exactly as a magic link would (`service.start_session`: MFA pending when TOTP is on); audit
     `auth.clerk_login {via: "email"}`.
4. No account: `login` → `409 clerk_no_account` (the page sends the person to `/signup`); `signup` → the signup choices
   (side, organisation, consents with version, locale, accepted terms) are checked with the same rules as an OAuth
   signup, the account is created verified (`method: "clerk"`), signed in, audit `auth.clerk_login {via: "signup"}`; a concurrent signup that took the address first → `409 clerk_failed`.
5. Throttle: 10 exchanges a minute per client IP (`login_attempts` ledger, HMAC digests). The token's Clerk session
   (`sid`) must be active and belong to the token's user (`GET /v1/sessions/{sid}`), and each session is spent once
   (`throttle.first_use`, 1 day): a replayed token, or a second token of a session already traded, gets `401
   clerk_token_invalid`.

## 4. Configuration (fail closed)

Backend (`backend/.env.example`): `CLERK_SECRET_KEY`, `CLERK_ISSUER` (the instance's Frontend API URL, https),
`CLERK_AUTHORIZED_PARTIES` (comma list of web origins; default `PUBLIC_BASE_URL`), `CLERK_API_URL` (default
`https://api.clerk.com`). Both of the first two or neither (start-up error otherwise); development-instance keys (`sk_test_`, an issuer under
`accounts.dev`) are refused when `APP_ENV` is staging or production; with neither, the exchange
answers 404, exactly like an unconfigured OAuth provider.

Frontend (`frontend/.env.example`): `CLERK_PUBLISHABLE_KEY`, read by the server at run time like `PUBLIC_DEMO` (never
inlined at build). Unset → no Clerk code is loaded or shown (the option and the lazy chunk are behind the key). The
secret key never reaches the frontend.

## 5. Work items

| # | Item | Files |
|---|---|---|
| 1 | Settings + pair validation | `bridge/config.py` |
| 2 | Verifier (PyJWT, JWKS cache, Backend API read; httpx so respx and the egress guard apply) | `bridge/auth/clerk.py` |
| 3 | Decision rules | `bridge/auth/clerk.py` |
| 4 | Endpoint `POST /api/auth/clerk/exchange` and its error messages | `bridge/auth/router.py`, `schemas.py` |
| 5 | Tests: unit (verifier: signature, alg, iss, azp, exp, nbf, kid rotation, size) and integration (rules §3, throttle, replay, MFA pending, 404 when off, CSRF required) | `tests/unit/auth/test_clerk.py`, `tests/integration/test_clerk_flows.py` |
| 6 | OpenAPI + frontend types | `backend/openapi.json`, `frontend/lib/api/schema.d.ts` |
| 7 | Frontend island: `@clerk/react`, loaded with `next/dynamic` only when the key is set | `frontend/components/auth/Clerk*.tsx` |
| 8 | Login and signup wiring (signup validates side/org/terms before Clerk opens) + i18n (en, sw) + error keys | `LoginForm.tsx`, `SignupForm.tsx`, `locales/*` |
| 9 | CSP: unchanged. It is report-only today and computed at build, while the key is read at run time; the enforced nonce CSP (Phase 8 edge) must add the Clerk Frontend API origin (`lib/auth/clerk.ts` `clerkFrontendApiOrigin`), `img.clerk.com` and `challenges.cloudflare.com` | `frontend/security-headers.ts` (Phase 8) |
| 10 | Docs: `.env.example`s, D-74, REQUIREMENTS row, this card | docs |

## 6. Critique of the plan (risks, and what answers each)

| Risk | Answer in the design |
|---|---|
| Account takeover by a Clerk account claiming someone's address | Only a Clerk-**verified** primary email (read from Clerk's Backend API with the secret key, not from client data) is used, and a Bridge account with an unverified address is never signed in. Same rule as Google/GitHub (REQ-AUTH-02 rule 2/3). |
| Forged or altered token | RS256 only (`alg` pinned; `none`/HS256 refused), key from the issuer's JWKS by `kid`, `iss` exact, `azp` in the allow-list, `exp`/`nbf`/`iat` required, 5 s leeway, 8 KB cap. |
| Replay of a captured token | Clerk session tokens live 60 s; the exchange also spends each Clerk session once and needs it active. |
| Clerk client fixation on a development instance (a link's `__clerk_db_jwt` names the attacker's Clerk client; security review round 2, MAJOR) | The page clears the dev-browser token from the URL and cookies before clerk-js loads for a new attempt and refuses a reopen on a client it does not hold; the backend needs the session active and spends it once; development keys refuse to start in staging and production. |
| Login CSRF (attacker's token posted from the victim's browser) | The endpoint is a POST behind the existing CSRF double-submit; a cross-site page cannot read the CSRF cookie. |
| Login CSRF through a planted Clerk session (a development-instance link carrying `__clerk_db_jwt`, or a session left over in the browser), which the page would otherwise trade for the attacker's Bridge account (security review MAJOR 1) | Clerk loads only after the person opens the option in this tab (no reopen from a URL hash). A per-tab attempt in sessionStorage (`components/auth/clerk-attempt.ts`, 15 min) must have seen Clerk signed out before a session is traded; a session already present is ended, never traded; each exchange spends the attempt. |
| Clerk's script shares the page with the password field (security review MINOR 1) | The page's own form is unmounted while Clerk's panel is open ("Back" restores it; a refused exchange closes the panel so the error shows in the form). clerk-js is still loaded from the Clerk Frontend API without SRI: pinning it (`clerkJSVersion`, or bundling) and listing it in the enforced CSP are Phase 8 items (D-74, THREAT_MODEL §1). |
| Two sessions drift (Clerk signed in, Bridge signed out) | The Clerk session is ended right after every exchange (success or refusal). Bridge logout therefore cannot be undone by a lingering Clerk session. |
| MFA bypass | Sign-in goes through `service.start_session`, so a TOTP account is `mfa_pending` and must pass `/auth/mfa`; Clerk's own MFA is extra, never a substitute. Step-up is unchanged. |
| Tenancy / RLS | The session is an ordinary Bridge session; `optional_session` binds the tenant as before. |
| CI egress / hermetic tests | JWKS and Backend API calls go through httpx; tests use respx fakes and locally generated RSA keys. |
| Clerk outage | Only the Clerk option fails (`503 clerk_unavailable`); passwords, magic links and OAuth are untouched. JWKS fetches are serialised per issuer and tried at most every 30 s; cached keys keep working for up to 24 h when a refetch fails (security review MINOR 2). |
| JS budget (AC-UX-3: ≤150 KB gz) | `@clerk/react` sits in a dynamic chunk fetched only on `/login`/`/signup` after the key check; other routes download nothing new. |
| CSP | Report-only today, so it blocks nothing; the Phase 8 enforced CSP must list the Clerk origins (item 9). Recorded so it is not forgotten. |
| Public demo | The exchange carries the `LOCKED` dependency like every other sign-in route. |
| Data protection (DPA 2019, personal data leaves Kenya) | Recorded as D-74 for the human: Clerk is a processor in the US; a DPA and transfer basis are needed before real users. Dev/test keys only meanwhile. |
| Schema drift (`openapi.json --check`) | Regenerated and committed with the endpoint. |
| A Clerk user without email (phone/username only) | Refused with `clerk_email_unverified`; the Clerk instance must require email (setup note in `.env.example`). |

Verdict: valid. The change is additive, behind configuration, uses no migration and leaves every existing route,
session rule and test path as it is. Residual risks: the vendor/data-protection decision (D-74) and the manual check
against a real Clerk development instance (needs the human's keys).
