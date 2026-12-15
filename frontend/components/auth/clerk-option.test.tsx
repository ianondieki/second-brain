import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLERK_ATTEMPT_KEY, startAttempt, markSignedOut } from "@/components/auth/clerk-attempt";
import { renderWithIntl } from "@/test/intl";

// REQ-AUTH-03: Clerk sign-in and sign-up on /login and /signup. Without a key nothing of Clerk shows; with one, a
// quiet secondary option opens Clerk's panel (mocked here: Clerk's own code never runs in tests), whose token is
// traded at POST /api/auth/clerk/exchange; signup checks the account type and terms first and sends them along.

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  token: "clerk-session-token-0123456789",
}));

vi.mock("@/lib/api/client", () => ({ api: { POST: mocks.post, GET: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: vi.fn() }),
  usePathname: () => "/login",
}));
vi.mock("@/lib/sign-in-return", () => ({ continueToReturnPath: vi.fn(async () => undefined) }));
vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/session")>()),
  continueAfterSignIn: vi.fn(async () => undefined),
}));
// next/dynamic resolves to this stand-in for Clerk's panel: a button that "signs in" and runs the page's callback.
vi.mock("next/dynamic", () => ({
  default: () =>
    function FakeClerkPanel({
      onSignedIn,
    }: {
      onSignedIn: (token: string | null) => Promise<{ ok: boolean; run: () => unknown }>;
    }) {
      return (
        <button type="button" onClick={async () => (await onSignedIn(mocks.token)).run()}>
          fake clerk sign-in
        </button>
      );
    },
}));

const { LoginForm } = await import("@/app/(public)/login/LoginForm");
const { SignupForm } = await import("@/app/(public)/signup/SignupForm");
const KEY = `pk_test_${btoa("clerk.example.accounts.dev$")}`;
const CONSENTS = { version: "v1", items: [] };

function ok(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) };
}

beforeEach(() => {
  mocks.post.mockReset();
  mocks.push.mockReset();
  window.sessionStorage.clear();
});
afterEach(cleanup);

describe("login", () => {
  it("shows nothing of Clerk without a key", () => {
    renderWithIntl(<LoginForm />);
    expect(screen.queryByRole("button", { name: "Continue another way" })).toBeNull();
  });

  it("trades the Clerk token for a Bridge session", async () => {
    mocks.post.mockResolvedValue(ok({ status: "signed_in", user: null, mfa_required: false }));
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue another way" }));
    fireEvent.click(await screen.findByRole("button", { name: "fake clerk sign-in" }));
    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith("/api/auth/clerk/exchange", {
        body: { token: mocks.token, intent: "login" },
      }),
    );
  });

  it("says when there is no account yet", async () => {
    mocks.post.mockResolvedValue({
      data: undefined,
      error: { detail: { code: "clerk_no_account", message: "x" } },
      response: new Response(null, { status: 409 }),
    });
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue another way" }));
    fireEvent.click(await screen.findByRole("button", { name: "fake clerk sign-in" }));
    expect(await screen.findByText("There is no account for that email yet. Create one to continue.")).toBeTruthy();
    // The panel closed so the page's own form, with the error, is back; the attempt is over.
    expect(screen.queryByRole("button", { name: "fake clerk sign-in" })).toBeNull();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(window.sessionStorage.getItem(CLERK_ATTEMPT_KEY)).toBeNull();
  });

  it("hides the password form while Clerk is open and brings it back", async () => {
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue another way" }));
    await screen.findByRole("button", { name: "fake clerk sign-in" });
    expect(screen.queryByLabelText("Password")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to email and password" }));
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "fake clerk sign-in" })).toBeNull();
    expect(window.sessionStorage.getItem(CLERK_ATTEMPT_KEY)).toBeNull();
  });

  it("never opens Clerk from a link alone", () => {
    window.history.replaceState(null, "", "/login#/factor-one");
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    expect(screen.queryByRole("button", { name: "fake clerk sign-in" })).toBeNull();
    window.history.replaceState(null, "", "/login");
  });

  it("drops a Clerk client named by a link before Clerk loads", async () => {
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=attacker");
    document.cookie = "__clerk_db_jwt=attacker; path=/";
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue another way" }));
    await screen.findByRole("button", { name: "fake clerk sign-in" });
    expect(window.location.search).toBe("");
    expect(document.cookie).not.toContain("__clerk_db_jwt");
    window.history.replaceState(null, "", "/login");
  });

  it("does not reopen on someone else's Clerk client", () => {
    startAttempt("login");
    markSignedOut("login");
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=attacker");
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    expect(screen.queryByRole("button", { name: "fake clerk sign-in" })).toBeNull();
    expect(window.sessionStorage.getItem(CLERK_ATTEMPT_KEY)).toBeNull();
    window.history.replaceState(null, "", "/login");
  });

  it("reopens after a provider round trip for this tab's own attempt", async () => {
    startAttempt("login");
    markSignedOut("login");
    renderWithIntl(<LoginForm clerkKey={KEY} />);
    expect(await screen.findByRole("button", { name: "fake clerk sign-in" })).toBeTruthy();
  });
});

describe("signup", () => {
  it("checks the account type and terms before Clerk opens", () => {
    renderWithIntl(<SignupForm initialConsents={CONSENTS} clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up another way" }));
    expect(screen.queryByRole("button", { name: "fake clerk sign-in" })).toBeNull();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("sends the chosen account type and terms with the token", async () => {
    mocks.post.mockResolvedValue(ok({ status: "signed_in", user: null, mfa_required: false }));
    renderWithIntl(<SignupForm initialConsents={CONSENTS} clerkKey={KEY} />);
    fireEvent.click(screen.getByRole("radio", { name: /developer/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /terms of service/ }));
    fireEvent.click(screen.getByRole("button", { name: "Sign up another way" }));
    fireEvent.click(await screen.findByRole("button", { name: "fake clerk sign-in" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    const [path, { body }] = mocks.post.mock.calls[0];
    expect(path).toBe("/api/auth/clerk/exchange");
    expect(body).toMatchObject({
      token: mocks.token,
      intent: "signup",
      signup: { side: "developer", org: null, consents_version: "v1", accept_terms: true },
    });
  });

  it("never offers Clerk for an invitation", () => {
    renderWithIntl(
      <SignupForm initialConsents={CONSENTS} clerkKey={KEY} invitation={{ token: "t".repeat(43), org: "Telco A" }} />,
    );
    expect(screen.queryByRole("button", { name: "Sign up another way" })).toBeNull();
  });
});
