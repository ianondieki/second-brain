import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ALL_PHOTOS } from "@/lib/photos/photos";
import { resolveServerTree } from "@/test/server-tree";

import { choosePhoto, Still } from "./Still";

// P29: a photograph of people at work in place of a drawing for an empty, waiting, finished or guiding state;
// decorative, small, none at all when the request asks to save data, and never the same one twice on a page.

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({
  headers: () => Object.assign(Promise.resolve(request.headers), { status: "fulfilled", value: request.headers }),
}));

beforeEach(() => {
  request.headers = new Headers();
});
afterEach(cleanup);

async function still(kind?: Parameters<typeof Still>[0]["kind"], seed?: string) {
  const { container } = render(<>{await resolveServerTree(<Still kind={kind} seed={seed} />)}</>);
  return container.querySelector<HTMLElement>("[data-still]")!;
}

const scenes = ALL_PHOTOS.filter((p) => p.role === "scene");

describe("Still", () => {
  it("draws a vendored photograph, decorative, with the small files only", async () => {
    const figure = await still("waiting", "/dev/engagements");
    const img = figure.querySelector("img")!;
    expect(figure.dataset.still).toBe("waiting");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("src")).toMatch(/^\/photos\/[a-z0-9-]+-800\.webp$/);
    expect(img.getAttribute("srcset")).not.toContain("1600");
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("sends no photograph when the request carries Save-Data: on, and keeps the box", async () => {
    request.headers = new Headers({ "Save-Data": "on" });
    const figure = await still("empty", "/dev/ideas");
    expect(figure.querySelector("img")).toBeNull();
    expect(figure.querySelector("[data-photo-saved]")).not.toBeNull();
  });
});

describe("choosePhoto", () => {
  it("draws from scenes of people at work only: no animal, no townscape, no named organisation's premises", () => {
    expect(scenes.length).toBeGreaterThanOrEqual(8);
    for (const p of scenes) {
      expect(p.institution).not.toBe(true);
      expect(p.slug).not.toMatch(/morning|giraffe|zebra|lion|elephant/);
    }
    for (const kind of ["empty", "waiting", "done", "guide"] as const) {
      expect(choosePhoto(kind, "/x", new Set())?.role).toBe("scene");
    }
  });

  it("is steady for one address and differs between addresses", () => {
    const first = choosePhoto("empty", "/dev/ideas", new Set());
    expect(choosePhoto("empty", "/dev/ideas", new Set())?.slug).toBe(first?.slug);
    const picks = new Set(["/a", "/b", "/c", "/d", "/e", "/f", "/g", "/h"].map((seed) => choosePhoto("empty", seed, new Set())?.slug));
    expect(picks.size).toBeGreaterThan(1);
  });

  it("never gives a photograph the page has already shown, and gives none once every scene is used", () => {
    const used = new Set<string>();
    for (let i = 0; i < scenes.length; i++) {
      const next = choosePhoto("empty", `/page-${i}`, used);
      expect(next).not.toBeNull();
      expect(used.has(next!.slug)).toBe(false);
      used.add(next!.slug);
    }
    expect(used.size).toBe(scenes.length);
    expect(choosePhoto("empty", "/one-more", used)).toBeNull();
  });
});
