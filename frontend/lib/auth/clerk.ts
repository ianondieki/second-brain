// Clerk sign-in (REQ-AUTH-03, D-74). Clerk proves who the person is once; the API's POST /api/auth/clerk/exchange then
// sets the ordinary Bridge session cookie, and the page ends the Clerk session (components/auth/ClerkPanel.tsx).
//
// The publishable key is read on the server at run time, as PUBLIC_DEMO is (lib/public-demo.ts): the same image runs
// with Clerk on or off, so the key is never inlined at build (no NEXT_PUBLIC_ variable). Pages pass it to their client
// forms as a prop; without it no Clerk code is downloaded or shown. The key is public by design (it names the
// instance's Frontend API); the secret key lives only in the API's environment.

/** The environment variable read by the login and signup pages. */
export const CLERK_KEY_VARIABLE = "CLERK_PUBLISHABLE_KEY";

type Env = Readonly<Record<string, string | undefined>>;

const KEY_PATTERN = /^pk_(test|live)_([A-Za-z0-9+/=_-]+)$/;
const HOST_PATTERN = /^[a-z0-9.-]+(:\d{1,5})?$/i;

function decodeBase64(text: string): string | null {
  try {
    return atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
}

/** The instance's Frontend API origin (https://…) encoded in a publishable key, or null for anything malformed. */
export function clerkFrontendApiOrigin(key: string): string | null {
  const match = KEY_PATTERN.exec(key);
  if (!match) return null;
  const decoded = decodeBase64(match[2]);
  if (!decoded?.endsWith("$")) return null;
  const host = decoded.slice(0, -1);
  return HOST_PATTERN.test(host) ? `https://${host.toLowerCase()}` : null;
}

/** The publishable key when set and well formed, read now (never cached, never inlined); otherwise null. */
export function clerkPublishableKey(env: Env = process.env): string | null {
  const value = env[CLERK_KEY_VARIABLE]?.trim();
  return value && clerkFrontendApiOrigin(value) ? value : null;
}
