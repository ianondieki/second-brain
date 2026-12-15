import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A "Check your email" tab moves on by itself once a link opens in another tab of the same browser (a browser has one
// set of cookies); a link opened in a different browser leaves it waiting, so it must never move on without a session.

const mocks = vi.hoisted(() => ({ get: vi.fn(), offline: false }));
// A plain function (not a spy) fails the call when offline: vitest 5 fails a test whose spy threw, even when caught.
vi.mock("@/lib/api/client", () => ({
  api: {
    GET: (...args: unknown[]) => {
      if (mocks.offline) throw new Error("network");
      return mocks.get(...args);
    },
    POST: vi.fn(),
  },
}));

const { announceSignedIn, useFollowSignIn } = await import("./follow-sign-in");

function Waiting({ onSignedIn }: { onSignedIn: () => void }) {
  useFollowSignIn(onSignedIn);
  return null;
}

const signedIn = { data: { id: "u1" }, error: undefined, response: new Response(null, { status: 200 }) };
const signedOut = { data: undefined, error: { detail: {} }, response: new Response(null, { status: 401 }) };

function focus() {
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  window.dispatchEvent(new Event("focus"));
}

beforeEach(() => {
  mocks.get.mockReset();
  mocks.offline = false;
});
afterEach(cleanup);

describe("follow a sign-in", () => {
  it("moves on when another tab announces a sign-in", async () => {
    const onSignedIn = vi.fn();
    render(<Waiting onSignedIn={onSignedIn} />);
    announceSignedIn();
    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1));
    expect(mocks.get).not.toHaveBeenCalled(); // the announcement is enough: no extra request
  });

  it("moves on once, however many signals follow", async () => {
    const onSignedIn = vi.fn();
    mocks.get.mockResolvedValue(signedIn);
    render(<Waiting onSignedIn={onSignedIn} />);
    announceSignedIn();
    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1));
    announceSignedIn();
    await act(async () => {
      focus();
    });
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it("moves on at focus when the session is already there", async () => {
    const onSignedIn = vi.fn();
    mocks.get.mockResolvedValue(signedIn);
    render(<Waiting onSignedIn={onSignedIn} />);
    await act(async () => {
      focus();
    });
    expect(mocks.get).toHaveBeenCalledWith("/api/auth/me");
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it("keeps waiting at focus when this browser is not signed in (the link opened in another browser)", async () => {
    const onSignedIn = vi.fn();
    mocks.get.mockResolvedValue(signedOut);
    render(<Waiting onSignedIn={onSignedIn} />);
    await act(async () => {
      focus();
    });
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("keeps waiting when the check fails (offline, API restarting)", async () => {
    const onSignedIn = vi.fn();
    mocks.offline = true;
    render(<Waiting onSignedIn={onSignedIn} />);
    await act(async () => {
      focus();
    });
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("does nothing after the page is left", async () => {
    const onSignedIn = vi.fn();
    const view = render(<Waiting onSignedIn={onSignedIn} />);
    view.unmount();
    announceSignedIn();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onSignedIn).not.toHaveBeenCalled();
  });
});
