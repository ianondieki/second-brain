"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";

import {
  clearDevBrowser,
  endAttempt,
  markSignedOut,
  mayExchange,
  mayReopen,
  spendAttempt,
  startAttempt,
} from "./clerk-attempt";
import type { AfterClerk, AttemptGuard, ClerkPanelProps } from "./ClerkPanel";

// Clerk's code is its own chunk, fetched only when the person opens this option (or returns from a provider).
const ClerkPanel = dynamic(() => import("./ClerkPanel"), { ssr: false });

function noSubscription(): () => void {
  return () => undefined;
}

export interface ClerkOptionProps extends Omit<ClerkPanelProps, "workingLabel" | "guard"> {
  labels: { or: string; open: string; hint: string; working: string; back: string };
  /** Checks the page's own fields first (signup: account type and terms); false keeps the option closed. */
  beforeOpen?: () => boolean;
  /**
   * The page's own form. It is not rendered while Clerk's panel is open, so Clerk's script never shares the document
   * with a typed password (security review, MINOR 1).
   */
  children: ReactNode;
}

/**
 * "Or continue another way" (REQ-AUTH-03): a quiet secondary choice under the page's own form. Rendered only when the
 * page has a Clerk publishable key; Clerk's component loads when it is opened, never from a link alone.
 */
export function ClerkOption({ labels, beforeOpen, mode, onSignedIn, publishableKey, children }: ClerkOptionProps) {
  const [opened, setOpened] = useState(false);
  const [closed, setClosed] = useState(false);
  // Reopened after a provider round trip, only for this tab's own attempt on this browser's own Clerk client
  // (clerk-attempt.ts). Read in the browser only, so the server renders it closed and nothing mismatches.
  const reopened = useSyncExternalStore(
    noSubscription,
    () => mayReopen(mode),
    () => false,
  );
  const open = opened || (reopened && !closed);

  const guard = useMemo<AttemptGuard>(
    () => ({
      sawSignedOut: () => markSignedOut(mode),
      mayExchange: () => mayExchange(mode),
      spent: () => spendAttempt(mode),
    }),
    [mode],
  );

  function openPanel() {
    if (beforeOpen && !beforeOpen()) return;
    clearDevBrowser(); // before clerk-js loads: never adopt a Clerk client named by a link
    startAttempt(mode);
    setOpened(true);
    setClosed(false);
  }

  const closePanel = useCallback(() => {
    endAttempt();
    setOpened(false);
    setClosed(true);
  }, []);

  // The attempt ends either way. On failure the panel closes first, so the page's form (and its error summary) is back.
  const signedIn = useCallback(
    async (token: string | null): Promise<AfterClerk> => {
      const after = await onSignedIn(token);
      return {
        ok: after.ok,
        run: async () => {
          if (after.ok) endAttempt();
          else closePanel();
          await after.run();
        },
      };
    },
    [onSignedIn, closePanel],
  );

  return (
    <>
      {open ? null : children}
      <section aria-labelledby="clerk-option" className="mt-8 flex flex-col gap-4">
        <p id="clerk-option" className="text-sm text-ink-soft">
          {labels.or}
        </p>
        <p className="text-ink">{labels.hint}</p>
        {open ? (
          <>
            <ClerkPanel
              publishableKey={publishableKey}
              mode={mode}
              workingLabel={labels.working}
              onSignedIn={signedIn}
              guard={guard}
            />
            <div>
              <Button variant="link" onClick={closePanel}>
                {labels.back}
              </Button>
            </div>
          </>
        ) : (
          <div>
            <Button variant="secondary" onClick={openPanel}>
              {labels.open}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
