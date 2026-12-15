import { beforeEach, describe, expect, it } from "vitest";

import {
  ATTEMPT_TTL_MS,
  CLERK_ATTEMPT_KEY,
  clearDevBrowser,
  endAttempt,
  hasForeignDevBrowser,
  mayReopen,
  markSignedOut,
  mayExchange,
  shouldReopen,
  spendAttempt,
  startAttempt,
} from "./clerk-attempt";

// REQ-AUTH-03, security review MAJOR 1: a Clerk session is traded only for this tab's own attempt, after Clerk was
// seen signed out in it; a session planted by a link (no attempt) or already present (not seen signed out) never is.

function clearCookies() {
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (name) document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

beforeEach(() => {
  window.sessionStorage.clear();
  clearCookies();
  window.history.replaceState(null, "", "/login");
});

describe("clerk attempt", () => {
  it("never allows an exchange without an attempt", () => {
    expect(mayExchange("login")).toBe(false);
    markSignedOut("login");
    expect(mayExchange("login")).toBe(false);
    expect(shouldReopen("login")).toBe(false);
  });

  it("needs a signed-out moment after the attempt starts", () => {
    startAttempt("login", 1_000);
    expect(mayExchange("login", 1_000)).toBe(false);
    markSignedOut("login", 2_000);
    expect(mayExchange("login", 2_000)).toBe(true);
    expect(shouldReopen("login", 2_000)).toBe(true);
  });

  it("is per mode", () => {
    startAttempt("signup", 1_000);
    markSignedOut("login", 1_000);
    expect(mayExchange("login", 1_000)).toBe(false);
    expect(mayExchange("signup", 1_000)).toBe(false);
  });

  it("expires", () => {
    startAttempt("login", 0);
    markSignedOut("login", 1);
    expect(mayExchange("login", ATTEMPT_TTL_MS)).toBe(true);
    expect(mayExchange("login", ATTEMPT_TTL_MS + 1)).toBe(false);
    expect(mayExchange("login", -1)).toBe(false);
  });

  it("is spent by an exchange until Clerk is signed out again", () => {
    startAttempt("login", 0);
    markSignedOut("login", 0);
    spendAttempt("login", 0);
    expect(mayExchange("login", 0)).toBe(false);
    markSignedOut("login", 0);
    expect(mayExchange("login", 0)).toBe(true);
  });

  it("ends", () => {
    startAttempt("login");
    markSignedOut("login");
    endAttempt();
    expect(window.sessionStorage.getItem(CLERK_ATTEMPT_KEY)).toBeNull();
    expect(mayExchange("login")).toBe(false);
  });

  it("ignores a malformed record", () => {
    window.sessionStorage.setItem(CLERK_ATTEMPT_KEY, "{not json");
    expect(mayExchange("login")).toBe(false);
    window.sessionStorage.setItem(
      CLERK_ATTEMPT_KEY,
      JSON.stringify({ mode: "admin", startedAt: 0, sawSignedOut: true }),
    );
    expect(mayExchange("login")).toBe(false);
  });
});

// Security review round 2: a link must not choose the Clerk client (development instances' `__clerk_db_jwt`).
describe("clerk development browser", () => {
  it("is cleared from the URL and the cookies before Clerk loads", () => {
    window.history.replaceState(null, "", "/login?next=%2Fdev&__clerk_db_jwt=attacker&__dev_session=old#top");
    document.cookie = "__clerk_db_jwt=mine; path=/";
    document.cookie = "__clerk_db_jwt_AbC123=mine; path=/";
    document.cookie = "bridge_other=keep; path=/";
    clearDevBrowser();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/login?next=%2Fdev#top");
    expect(document.cookie).not.toContain("__clerk_db_jwt");
    expect(document.cookie).toContain("bridge_other=keep");
  });

  it("keeps the cookie of a Clerk already loaded in this page, but still cleans the URL", () => {
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=attacker");
    document.cookie = "__clerk_db_jwt=mine; path=/";
    Object.assign(window, { Clerk: {} });
    try {
      clearDevBrowser();
    } finally {
      delete (window as { Clerk?: unknown }).Clerk;
    }
    expect(window.location.search).toBe("");
    expect(document.cookie).toContain("__clerk_db_jwt=mine");
  });

  it("is foreign when the URL names a client this browser does not hold", () => {
    expect(hasForeignDevBrowser()).toBe(false);
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=attacker");
    expect(hasForeignDevBrowser()).toBe(true);
    document.cookie = "__clerk_db_jwt_AbC123=attacker; path=/";
    expect(hasForeignDevBrowser()).toBe(false);
    window.history.replaceState(null, "", "/login#__clerk_db_jwt[attacker]");
    expect(hasForeignDevBrowser()).toBe(true);
  });

  it("stops a reopen on someone else's client and ends the attempt", () => {
    startAttempt("login");
    markSignedOut("login");
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=attacker");
    expect(mayReopen("login")).toBe(false);
    expect(window.location.search).toBe("");
    expect(window.sessionStorage.getItem(CLERK_ATTEMPT_KEY)).toBeNull();
  });

  it("reopens on this browser's own client", () => {
    startAttempt("login");
    markSignedOut("login");
    document.cookie = "__clerk_db_jwt=mine; path=/";
    window.history.replaceState(null, "", "/login?__clerk_db_jwt=mine");
    expect(mayReopen("login")).toBe(true);
    window.history.replaceState(null, "", "/login");
    expect(mayReopen("login")).toBe(true);
  });
});
