// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// REQ-UX-01..04 (P16 design system; values from P20, D-55): every colour mix that was repeated inline is a named token in globals.css, exposed
// as a Tailwind utility, and no component spells one of them out again (docs/platform/design/p16-design-system.md).

const root = fileURLToPath(new URL("..", import.meta.url));
const css = readFileSync(join(root, "app/globals.css"), "utf8");

// The plan's token table, as Tailwind writes the mix inside an arbitrary value (spaces become underscores).
const MIXES: Record<string, string> = {
  "accent-strong": "color-mix(in oklab, var(--accent) 82%, var(--ink))",
  "wash-soft": "color-mix(in oklab, var(--accent-wash) 55%, var(--paper))",
  "error-wash": "color-mix(in oklab, var(--error) 7%, var(--field))",
  "ok-wash": "color-mix(in oklab, var(--ok) 7%, var(--field))",
  "error-line": "color-mix(in oklab, var(--error) 45%, var(--paper))",
  "ok-line": "color-mix(in oklab, var(--ok) 45%, var(--paper))",
  "accent-line": "color-mix(in oklab, var(--accent) 35%, var(--paper))",
  "warm-line": "color-mix(in oklab, var(--warm) 40%, var(--paper))",
  scrim: "color-mix(in oklab, var(--night) 55%, transparent)",
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("design tokens", () => {
  it.each(Object.entries(MIXES))("defines --%s once and exposes it as a colour utility", (name, mix) => {
    expect(css).toContain(`--${name}: ${mix};`);
    expect(css).toContain(`--color-${name}: var(--${name});`);
  });

  // Two elevations (D-52), lit by one light (P29): each is layered (five shadows, each fainter than the last), tinted
  // from the ink's violet in light mode and from near-black violet in dark mode, with a 1 px lit rim on the top edge;
  // each is declared for light, dark and the system-dark fallback, and a night surface carries its own card shadow.
  it("has a layered card shadow and overlay shadow with a lit rim, for both modes", () => {
    expect(css).toContain("--shadow-card:\n    inset 0 1px 0 rgb(255 255 255 / 0.9), 0 1px 1px rgb(52 36 120 / 0.05)");
    expect(css).toContain("--shadow-overlay:\n    inset 0 1px 0 rgb(255 255 255 / 0.9), 0 2px 3px rgb(52 36 120 / 0.06)");
    expect(css.match(/--shadow-card:\n\s+inset 0 1px 0 /g)).toHaveLength(4);
    expect(css.match(/--shadow-overlay:\n\s+inset 0 1px 0 /g)).toHaveLength(3);
    // Each set of tokens that brings a shadow brings the face light and the grain with it.
    expect(css.match(/--face-light: /g)).toHaveLength(4);
    expect(css.match(/--grain: /g)).toHaveLength(4);
  });

  it("lights a card's face and follows a mouse with a spotlight only where a fine hovering pointer exists", () => {
    expect(css).toMatch(/@property --spot-a \{\s+syntax: "<number>";/);
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s+\.lit:hover,\s+\.shadow-card:hover \{\s+--spot-a: 1;/);
    // Reduced motion: the spotlight is off and does not fade (its media query is not the file's last plain one).
    expect(css).toMatch(/@media screen and \(prefers-reduced-motion: reduce\) \{\s+\.lit,\s+\.shadow-card \{\s+transition: none;/);
  });

  // Dark mode is its own set of steps, not a flip: every colour token the light set declares, the dark set declares.
  it("hides a remembered tour and a remembered celebration, whole, before paint", () => {
    // The inline scripts mark <html> (components/tour/tour-store.ts, components/tracker/celebration-store.ts); the
    // celebration's rule must target the shell, which holds the card and its button, never the card alone.
    expect(css).toContain('html[data-tour-seen~="developer"] [data-tour-side="developer"]');
    expect(css).toContain('html[data-tour-seen~="org"] [data-tour-side="org"]');
    expect(css).toMatch(/html\[data-celebration-seen\] \[data-celebration-shell\] \{\s*display: none;/);
    expect(css).not.toMatch(/html\[data-celebration-seen\] \[data-celebration\]/);
  });

  it("declares every colour token for dark mode too", () => {
    const light = css.slice(css.indexOf("\n:root {"), css.indexOf("\nhtml[data-theme=\"dark\"] {"));
    const dark = css.slice(css.indexOf("\nhtml[data-theme=\"dark\"] {"), css.indexOf("\n@media (prefers-color-scheme: dark)"));
    const names = (block: string) => [...block.matchAll(/^\s+(--[a-z-]+): #/gm)].map((m) => m[1]).sort();
    expect(names(dark)).toEqual(names(light));
    expect(dark).toContain("color-scheme: dark;");
  });

  it("is read through its utility: no component writes a token's mix inline", () => {
    const inline = Object.values(MIXES).map((mix) => mix.replaceAll(", ", ",").replaceAll(" ", "_"));
    const found = [...sources(join(root, "app")), ...sources(join(root, "components"))].flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return inline.filter((mix) => text.includes(mix)).map((mix) => `${file}: ${mix}`);
    });
    expect(found).toEqual([]);
  });
});
