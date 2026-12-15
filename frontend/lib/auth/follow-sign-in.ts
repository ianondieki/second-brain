"use client";

import { useEffect, useRef } from "react";

import { api } from "@/lib/api/client";

// "Check your email" waits in one tab while the link opens in another. A sign-in link signs in the browser that opens
// it, and a browser has one set of cookies, so a waiting tab of the same browser only needs to be told (or to look)
// to move on. A different browser (an editor's built-in browser, another device) has its own cookies: the person is
// signed in there, and this tab keeps waiting. Nothing but the word "signed-in" is sent; the session stays in cookies.
const CHANNEL = "bridge.auth";
const SIGNED_IN = "signed-in";

/** Tell the other tabs of this browser that a sign-in just completed here. */
export function announceSignedIn(): void {
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage(SIGNED_IN);
    channel.close();
  } catch {
    // No BroadcastChannel (old browser, private mode): waiting tabs still notice when they regain focus.
  }
}

/**
 * Calls `onSignedIn` once when this browser becomes signed in while the page waits: at the announcement of another
 * tab, or on regaining focus when the session is already there (browsers without BroadcastChannel, a tab that was
 * asleep).
 */
export function useFollowSignIn(onSignedIn: () => void): void {
  const latest = useRef(onSignedIn);
  useEffect(() => {
    latest.current = onSignedIn;
  });

  useEffect(() => {
    let done = false;
    const follow = () => {
      if (done) return;
      done = true;
      latest.current();
    };

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        if (event.data === SIGNED_IN) follow();
      };
    } catch {
      channel = null;
    }

    const look = async () => {
      if (done || document.visibilityState === "hidden") return;
      try {
        const { data } = await api.GET("/api/auth/me");
        if (data) follow();
      } catch {
        // Offline or the API is restarting: look again at the next focus.
      }
    };
    window.addEventListener("focus", look);
    document.addEventListener("visibilitychange", look);

    return () => {
      done = true;
      channel?.close();
      window.removeEventListener("focus", look);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
}
