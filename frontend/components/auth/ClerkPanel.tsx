"use client";

import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from "@clerk/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * What to do once the Clerk session has ended. `ok`: Bridge accepted the token (navigate on); otherwise `run` shows the
 * error and ClerkOption closes the panel so the page's own form, where the error appears, is back.
 */
export interface AfterClerk {
  ok: boolean;
  run: () => void | Promise<void>;
}

/**
 * This tab's sign-in attempt (components/auth/clerk-attempt.ts). A Clerk session is traded only when this tab opened
 * the option and saw Clerk signed out since: a session that was already there (planted by someone else, or left
 * over) is ended instead, so a link cannot sign a person in to someone else's account (security review, MAJOR 1).
 */
export interface AttemptGuard {
  /** Clerk is loaded and signed out in this tab: a sign-in that follows is this person's own. */
  sawSignedOut: () => void;
  /** True when this tab started the attempt and saw Clerk signed out since. */
  mayExchange: () => boolean;
  /** The token was taken: a retry needs a fresh signed-out moment. */
  spent: () => void;
}

export interface ClerkPanelProps {
  publishableKey: string;
  mode: "login" | "signup";
  /** Shown while the token is exchanged (a status message). */
  workingLabel: string;
  /** Trade the Clerk session token (null when Clerk gave none) for a Bridge session; returns what to do next. */
  onSignedIn: (token: string | null) => Promise<AfterClerk>;
  guard: AttemptGuard;
}

/**
 * Clerk's own sign-in or sign-up (REQ-AUTH-03), loaded on demand by ClerkOption (next/dynamic), so no other page
 * downloads it. Once Clerk reports a signed-in user that this tab signed in, the 60-second session token is traded for
 * a Bridge session and the Clerk session is ended at once, whatever the answer: the Bridge session is the only one the
 * app uses, so logging out of Bridge can never be undone by a Clerk session left behind.
 */
export default function ClerkPanel({ publishableKey, ...props }: ClerkPanelProps) {
  const router = useRouter();
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      // Clerk's own extra steps (a provider sign-up that still needs a username, a transfer between sign-in and
      // sign-up) go to these two URLs. Unset, they default to Clerk's hosted pages (<instance>.accounts.dev) and the
      // person leaves the app. Both pages reopen the panel for this tab's own attempt (ClerkOption).
      signInUrl="/login"
      signUpUrl="/signup"
      routerPush={(to) => router.push(to)}
      routerReplace={(to) => router.replace(to)}
    >
      <Exchange {...props} />
    </ClerkProvider>
  );
}

function Exchange({ mode, workingLabel, onSignedIn, guard }: Omit<ClerkPanelProps, "publishableKey">) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const clerk = useClerk();
  const pathname = usePathname();
  const started = useRef(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!isLoaded || started.current) return;
    if (!isSignedIn) {
      guard.sawSignedOut();
      return;
    }
    started.current = true;
    if (!guard.mayExchange()) {
      // A Clerk session this tab did not just create: end it, never trade it. The sign-in form then shows. Clerk
      // reports the signed-out state before signOut resolves (while `started` still blocks this effect), so the
      // signed-out moment is recorded here; otherwise the person's own sign-in that follows would be ended too.
      void clerk
        .signOut(() => undefined)
        .catch(() => undefined)
        .finally(() => {
          started.current = false;
          if (!clerk.session) guard.sawSignedOut();
        });
      return;
    }
    guard.spent();
    void (async () => {
      setWorking(true);
      let token: string | null = null;
      try {
        token = await getToken();
      } catch {
        token = null;
      }
      const after = await onSignedIn(token);
      try {
        await clerk.signOut(async () => {
          await after.run();
        });
      } catch {
        await after.run();
      }
      started.current = false;
      setWorking(false);
    })();
  }, [isLoaded, isSignedIn, getToken, clerk, onSignedIn, guard]);

  if (working) {
    return (
      <p role="status" className="text-ink">
        {workingLabel}
      </p>
    );
  }
  // Back to this very page after Clerk finishes (its own steps live in the URL hash); the effect above then trades
  // the token. A provider sign-in that leaves the site returns here too (ClerkOption reopens the panel for this tab's
  // own attempt only).
  return mode === "login" ? (
    <SignIn routing="hash" forceRedirectUrl={pathname} withSignUp={false} />
  ) : (
    <SignUp routing="hash" forceRedirectUrl={pathname} />
  );
}
