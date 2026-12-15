import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AfterClerk, AttemptGuard } from "./ClerkPanel";

// REQ-AUTH-03, security review MAJOR 1: the panel trades a Clerk session only when the guard allows it (this tab's own
// attempt, seen signed out first). A session already present when the panel loads (planted by a link, or left over) is
// ended, never traded. Clerk's own code is mocked: only its hooks' answers matter here.

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: false },
  session: null as object | null,
  getToken: vi.fn(async () => "clerk-session-token-0123456789"),
  signOut: vi.fn(async (after?: () => unknown) => {
    await after?.();
  }),
}));

vi.mock("@clerk/react", () => ({
  ClerkProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SignIn: () => <p>clerk sign-in form</p>,
  SignUp: () => <p>clerk sign-up form</p>,
  useAuth: () => ({ ...clerk.auth, getToken: clerk.getToken }),
  useClerk: () => ({
    signOut: clerk.signOut,
    get session() {
      return clerk.session;
    },
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/login",
}));

const { default: ClerkPanel } = await import("./ClerkPanel");

type Exchange = (token: string | null) => Promise<AfterClerk>;

// Behaves like clerk-attempt.ts: once spent, no further exchange until a new signed-out moment.
function guard(allowed: boolean): AttemptGuard & { calls: string[] } {
  const calls: string[] = [];
  let may = allowed;
  return {
    calls,
    sawSignedOut: () => calls.push("sawSignedOut"),
    mayExchange: () => may,
    spent: () => {
      may = false;
      calls.push("spent");
    },
  };
}

function panel(g: AttemptGuard, onSignedIn: Exchange) {
  render(
    <ClerkPanel
      publishableKey="pk_test_x"
      mode="login"
      workingLabel="Signing you in…"
      onSignedIn={onSignedIn}
      guard={g}
    />,
  );
}

beforeEach(() => {
  clerk.auth = { isLoaded: true, isSignedIn: false };
  clerk.session = null;
  clerk.getToken.mockClear();
  clerk.signOut.mockClear();
});
afterEach(cleanup);

describe("ClerkPanel", () => {
  it("records a signed-out moment and shows Clerk's form", () => {
    const g = guard(false);
    const onSignedIn = vi.fn<Exchange>();
    panel(g, onSignedIn);
    expect(screen.getByText("clerk sign-in form")).toBeTruthy();
    expect(g.calls).toEqual(["sawSignedOut"]);
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("ends a session it did not see start, without trading it", async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true };
    const g = guard(false);
    const onSignedIn = vi.fn<Exchange>();
    panel(g, onSignedIn);
    await waitFor(() => expect(clerk.signOut).toHaveBeenCalledTimes(1));
    expect(clerk.getToken).not.toHaveBeenCalled();
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(g.calls).not.toContain("spent");
    // Clerk reported signed out while the effect was blocked: the moment is recorded once signOut is done, so the
    // person's own sign-in that follows can be traded (security review round 2, MINOR).
    await waitFor(() => expect(g.calls).toEqual(["sawSignedOut"]));
  });

  it("records no signed-out moment when ending the session failed", async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true };
    clerk.session = { id: "sess_planted" };
    clerk.signOut.mockRejectedValueOnce(new Error("offline"));
    const g = guard(false);
    panel(g, vi.fn<Exchange>());
    await waitFor(() => expect(clerk.signOut).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(g.calls).toEqual([]);
  });

  it("trades this tab's own sign-in once, then ends the Clerk session", async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true };
    const g = guard(true);
    const run = vi.fn();
    const onSignedIn = vi.fn<Exchange>(async () => ({ ok: true, run }));
    panel(g, onSignedIn);
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(g.calls.filter((call) => call === "spent")).toEqual(["spent"]);
    expect(g.calls[0]).toBe("spent");
    expect(onSignedIn).toHaveBeenCalledTimes(1);
    expect(onSignedIn).toHaveBeenCalledWith("clerk-session-token-0123456789");
    // The mock's Clerk never reports signed out, so a later render ends it again rather than trading a second time.
    expect(clerk.signOut).toHaveBeenCalled();
  });

  it("still shows the outcome when ending the Clerk session fails", async () => {
    clerk.auth = { isLoaded: true, isSignedIn: true };
    clerk.signOut.mockRejectedValueOnce(new Error("offline"));
    const run = vi.fn();
    panel(
      guard(true),
      vi.fn<Exchange>(async () => ({ ok: false, run })),
    );
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
  });
});
