// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LightPointer } from "./LightPointer";

function mockMedia(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

function move(
  el: Element,
  init: { clientX: number; clientY: number; pointerType?: string },
) {
  const event = new MouseEvent("pointermove", {
    bubbles: true,
    clientX: init.clientX,
    clientY: init.clientY,
  });
  Object.defineProperty(event, "pointerType", {
    value: init.pointerType ?? "mouse",
  });
  el.dispatchEvent(event);
}

describe("LightPointer", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    document.body.innerHTML =
      '<div class="lit" id="card"><span id="inner">x</span></div><p id="other">y</p>';
    const card = document.getElementById("card")!;
    card.getBoundingClientRect = () => ({
      left: 100,
      top: 50,
      right: 300,
      bottom: 150,
      width: 200,
      height: 100,
      x: 100,
      y: 50,
      toJSON() {},
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("hands the pointer's place inside a lit card to the card, as pixels from its top left", () => {
    mockMedia(true);
    render(<LightPointer />);
    move(document.getElementById("inner")!, { clientX: 130, clientY: 90 });
    const card = document.getElementById("card")!;
    expect(card.style.getPropertyValue("--mx")).toBe("30px");
    expect(card.style.getPropertyValue("--my")).toBe("40px");
  });

  it("leaves everything else alone", () => {
    mockMedia(true);
    render(<LightPointer />);
    move(document.getElementById("other")!, { clientX: 130, clientY: 90 });
    expect(
      document.getElementById("card")!.style.getPropertyValue("--mx"),
    ).toBe("");
  });

  it("attaches nothing without a fine hovering pointer, and ignores a touch", () => {
    mockMedia(false);
    const { unmount } = render(<LightPointer />);
    move(document.getElementById("inner")!, { clientX: 130, clientY: 90 });
    expect(
      document.getElementById("card")!.style.getPropertyValue("--mx"),
    ).toBe("");
    unmount();
    mockMedia(true);
    render(<LightPointer />);
    move(document.getElementById("inner")!, {
      clientX: 130,
      clientY: 90,
      pointerType: "touch",
    });
    expect(
      document.getElementById("card")!.style.getPropertyValue("--mx"),
    ).toBe("");
  });
});
