// This tab's Clerk sign-in attempt (REQ-AUTH-03; security review MAJOR 1). sessionStorage is per tab and survives a
// provider sign-in that leaves the site and comes back, but another site, a mailed link or another tab cannot write it.
// The exchange runs only for an attempt this tab started, within ATTEMPT_TTL_MS, after Clerk was seen signed out in
// this tab since it started: a Clerk session planted before (a development-instance URL token, a tossed cookie) or
// left over is ended, never traded for a Bridge session.

export type ClerkMode = "login" | "signup";

export const CLERK_ATTEMPT_KEY = "bridge.clerk.attempt";
export const ATTEMPT_TTL_MS = 15 * 60 * 1000;

interface Attempt {
  mode: ClerkMode;
  startedAt: number;
  sawSignedOut: boolean;
}

function read(): Attempt | null {
  try {
    const raw = window.sessionStorage.getItem(CLERK_ATTEMPT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Attempt>;
    if ((value.mode !== "login" && value.mode !== "signup") || typeof value.startedAt !== "number") return null;
    return { mode: value.mode, startedAt: value.startedAt, sawSignedOut: value.sawSignedOut === true };
  } catch {
    return null;
  }
}

function write(attempt: Attempt | null): void {
  try {
    if (attempt) window.sessionStorage.setItem(CLERK_ATTEMPT_KEY, JSON.stringify(attempt));
    else window.sessionStorage.removeItem(CLERK_ATTEMPT_KEY);
  } catch {
    // No storage (private mode): no attempt can be proven, so a provider round trip starts over.
  }
}

function live(mode: ClerkMode, now: number): Attempt | null {
  const attempt = read();
  if (!attempt || attempt.mode !== mode || now - attempt.startedAt > ATTEMPT_TTL_MS || now < attempt.startedAt) {
    return null;
  }
  return attempt;
}

/** The person opened the option in this tab: a new attempt, not yet seen signed out. */
export function startAttempt(mode: ClerkMode, now = Date.now()): void {
  write({ mode, startedAt: now, sawSignedOut: false });
}

/** Clerk is loaded and signed out in this tab during the attempt. */
export function markSignedOut(mode: ClerkMode, now = Date.now()): void {
  const attempt = live(mode, now);
  if (attempt && !attempt.sawSignedOut) write({ ...attempt, sawSignedOut: true });
}

/** A Clerk session may be traded: this tab's attempt, live, seen signed out since it started. */
export function mayExchange(mode: ClerkMode, now = Date.now()): boolean {
  return live(mode, now)?.sawSignedOut === true;
}

/** The token was taken: a retry within the same attempt needs a new signed-out moment first. */
export function spendAttempt(mode: ClerkMode, now = Date.now()): void {
  const attempt = live(mode, now);
  if (attempt) write({ ...attempt, sawSignedOut: false });
}

/** Reopen the option on return from a provider: only this tab's live attempt that had reached Clerk's form. */
export function shouldReopen(mode: ClerkMode, now = Date.now()): boolean {
  return mayExchange(mode, now);
}

export function endAttempt(): void {
  write(null);
}

// ---------------------------------------------------------------- Clerk development browser (security review round 2)
// A Clerk development instance names the browser's Clerk client by a "dev browser" token, which clerk-js reads from a
// `__clerk_db_jwt` URL parameter and keeps in a `__clerk_db_jwt*` cookie. A link carrying someone else's token would
// put the person's sign-in on that someone's client. Before Clerk loads for a new attempt both are cleared, so clerk-js
// starts a client of its own; on a reopen, a token in the URL must be the one this browser already holds. Production
// instances ignore the parameter (and the backend refuses development keys outside dev and test).

const DEV_BROWSER_KEY = "__clerk_db_jwt";
const LEGACY_DEV_BROWSER_KEY = "__dev_session";

function devBrowserCookies(): Map<string, string> {
  const found = new Map<string, string>();
  for (const part of document.cookie.split(";")) {
    const at = part.indexOf("=");
    const name = (at < 0 ? part : part.slice(0, at)).trim();
    if (name === DEV_BROWSER_KEY || name.startsWith(`${DEV_BROWSER_KEY}_`)) {
      found.set(name, at < 0 ? "" : decodeURIComponent(part.slice(at + 1).trim()));
    }
  }
  return found;
}

function urlWithoutDevBrowser(href: string): URL {
  const url = new URL(href);
  url.searchParams.delete(DEV_BROWSER_KEY);
  url.searchParams.delete(LEGACY_DEV_BROWSER_KEY);
  url.hash = url.hash.replace(/__clerk_db_jwt(\[[^\]]*\]|=[^&]*)/, "");
  if (url.hash === "#") url.hash = "";
  return url;
}

/**
 * Drop any dev-browser token from the address bar and the cookies, so Clerk starts a client of this tab's own. Once
 * clerk-js has loaded in this page its client is already its own (the URL was cleaned before that load) and it keeps
 * using its cookie, which is then left alone ("Back" and open again, or /login to /signup without a reload).
 */
export function clearDevBrowser(): void {
  const clean = urlWithoutDevBrowser(window.location.href);
  if (clean.href !== window.location.href) window.history.replaceState(window.history.state, "", clean);
  if ("Clerk" in window) return;
  for (const name of devBrowserCookies().keys()) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    document.cookie = `${name}=; Max-Age=0; path=/; domain=${window.location.hostname}`;
  }
}

/** A dev-browser token in the URL that this browser does not already hold: someone else's client. */
export function hasForeignDevBrowser(): boolean {
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get(DEV_BROWSER_KEY) || url.searchParams.get(LEGACY_DEV_BROWSER_KEY);
  const inHash = /__clerk_db_jwt/.test(url.hash);
  if (!fromUrl && !inHash) return false;
  if (inHash) return true;
  return ![...devBrowserCookies().values()].includes(fromUrl as string);
}

/**
 * Reopen Clerk on return from a provider only for this tab's live attempt, and never on someone else's Clerk client:
 * a foreign dev-browser token in the URL ends the attempt and is dropped, and the option stays closed.
 */
export function mayReopen(mode: ClerkMode, now = Date.now()): boolean {
  if (!shouldReopen(mode, now)) return false;
  if (!hasForeignDevBrowser()) return true;
  clearDevBrowser();
  endAttempt();
  return false;
}
