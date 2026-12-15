import { describe, expect, it } from "vitest";

import { CLERK_KEY_VARIABLE, clerkFrontendApiOrigin, clerkPublishableKey } from "./clerk";

// REQ-AUTH-03: the Clerk publishable key is read at run time on the server; a malformed key turns Clerk off.

const KEY = `pk_test_${btoa("clerk.example.accounts.dev$")}`;

describe("Clerk publishable key", () => {
  it("names the instance's Frontend API origin", () => {
    expect(clerkFrontendApiOrigin(KEY)).toBe("https://clerk.example.accounts.dev");
    expect(clerkFrontendApiOrigin(`pk_live_${btoa("clerk.bridge.co.ke$")}`)).toBe("https://clerk.bridge.co.ke");
  });

  it("refuses anything that is not a publishable key", () => {
    for (const bad of ["", "sk_test_abc", `pk_test_${btoa("no-dollar")}`, `pk_test_${btoa("evil/path$")}`, "pk_test_%%%"]) {
      expect(clerkFrontendApiOrigin(bad)).toBeNull();
    }
  });

  it("is off unless the variable holds a valid key", () => {
    expect(clerkPublishableKey({})).toBeNull();
    expect(clerkPublishableKey({ [CLERK_KEY_VARIABLE]: "  " })).toBeNull();
    expect(clerkPublishableKey({ [CLERK_KEY_VARIABLE]: "sk_test_secret" })).toBeNull();
    expect(clerkPublishableKey({ [CLERK_KEY_VARIABLE]: ` ${KEY} ` })).toBe(KEY);
  });

  it("is never a NEXT_PUBLIC_ variable (it must not be inlined at build)", () => {
    expect(CLERK_KEY_VARIABLE.startsWith("NEXT_PUBLIC_")).toBe(false);
  });
});
