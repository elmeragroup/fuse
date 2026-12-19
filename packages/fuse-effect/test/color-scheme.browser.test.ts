import * as Layer from "effect/Layer";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import * as FuseColorScheme from "../src/color-scheme";
import {
  ReadersPage,
  STORAGE_KEY,
  firstPaint,
  resetColorSchemeDocument,
  rootScheme,
} from "./color-scheme-fixtures";
import type { Reader } from "./color-scheme-fixtures";
import { mountEffect } from "./mount";
import { stopAll } from "./mount-core";

// Unit under test: `@elmeragroup/fuse-effect/color-scheme` on the real browser platform, through
// its public entry. Its expectations are literals from two oracles. React Fuse's `color-scheme-root`
// and `use-color-scheme` browser tests pin the preference, resolution and persistence rules: a
// stored preference wins over the default, `system` resolves against `(prefers-color-scheme: dark)`,
// a forced scheme holds the root while the preference still persists, and a set writes storage and
// then the root. The delivery order is this entry's own contract, as the module's Delivery bullet
// states it: each reader receives every state from its attachment, in the order the runtime
// published them. React Fuse's hook can skip a state, so its tests are no oracle for that order.

const SCHEME_QUERY = "(prefers-color-scheme: dark)";

/** Runs `body` with the system scheme emulated as light and forced colors off, then clears both. */
const withLightSystem = (body: () => Promise<void>) =>
  withForcedColors("none", body, { colorScheme: "light" });

/**
 * Emulates `scheme` and resolves once a `change` listener the test adds now has run. The browser
 * fires every scheme query's `change` in one task, in the order the queries were made, so a
 * listener the layer added earlier has run by then too.
 */
async function flipSystem(scheme: "light" | "dark"): Promise<void> {
  const query = window.matchMedia(SCHEME_QUERY);
  const changed = new Promise<void>((resolve) => {
    query.addEventListener("change", () => resolve(), { once: true });
  });
  await commands.emulateMedia({ colorScheme: scheme });
  await changed;
}

/** Mounts a `SchemeReader` per entry of `readers`, with `layer` provided around the mount. */
function mountReaders(layer: Layer.Layer<never> | undefined, readers: ReadonlyArray<Reader>) {
  return mountEffect((container, key) => {
    const mount = BrowserHost.mount(ReadersPage, { readers }, container, { key });
    return layer === undefined ? mount : Layer.provide(mount, layer);
  });
}

const text = (name: string) => page.getByRole("status", { name, exact: true });

/** Every state the reader labeled `label` received, in order, as `colorScheme/resolvedColorScheme`. */
const history = (label: string) => text(`${label} history`).element().textContent;

// Stops the layer before the reset, so no listener of a case's layer writes after it.
afterEach(async ({ task }) => {
  await saveFailure(task);
  await stopAll();
  resetColorSchemeDocument();
  vi.restoreAllMocks();
});

describe("FuseColorScheme.layer", () => {
  it("follows a live system change while the preference is system, with a reader", async () => {
    await withLightSystem(async () => {
      firstPaint();
      mountReaders(FuseColorScheme.layer(), [{ label: "page", value: "dark" }]);
      await expect.element(text("page scheme")).toHaveTextContent("system/light");
      expect(rootScheme()).toBe("light");

      await flipSystem("dark");

      expect(rootScheme()).toBe("dark");
      await expect.element(text("page scheme")).toHaveTextContent("system/dark");
    });
  });

  it("writes the root and follows a live system change with no reader on the page", async () => {
    await withLightSystem(async () => {
      // No first-paint script, so the root's first value is the layer's own write.
      mountReaders(FuseColorScheme.layer(), []);
      await expect.poll(() => rootScheme()).toBe("light");

      await flipSystem("dark");

      expect(rootScheme()).toBe("dark");
    });
  });

  it("follows another document's storage change in the window it is given", async () => {
    localStorage.setItem(STORAGE_KEY, "light");
    const frame = document.createElement("iframe");
    document.body.append(frame);
    try {
      const inner = frame.contentWindow;
      const innerDocument = frame.contentDocument;
      if (inner === null || innerDocument === null) throw new Error("the iframe has no document");
      mountEffect(
        (container, key) =>
          Layer.provide(
            BrowserHost.mount(ReadersPage, { readers: [{ label: "frame", value: "dark" }] }, container, {
              key,
            }),
            FuseColorScheme.layer({ window: inner })
          ),
        innerDocument.body
      );
      const scheme = () => innerDocument.querySelector('[aria-label="frame scheme"]')?.textContent;
      await expect.poll(scheme).toBe("light/light");
      expect(rootScheme(innerDocument)).toBe("light");

      // This page is the other document: its write reaches the iframe's window as a `storage` event.
      localStorage.setItem(STORAGE_KEY, "dark");

      await expect.poll(scheme).toBe("dark/dark");
      expect(rootScheme(innerDocument)).toBe("dark");
      expect(rootScheme()).toBeNull();
    } finally {
      frame.remove();
    }
  });

  it("sets an app-chosen scheme from a component's update, persists it, and sends it to every reader", async () => {
    localStorage.setItem(STORAGE_KEY, "light");
    firstPaint();
    mountReaders(FuseColorScheme.layer(), [
      { label: "first", value: "dark" },
      { label: "second", value: "dark" },
    ]);
    await expect.element(text("first scheme")).toHaveTextContent("light/light");
    await expect.element(text("second scheme")).toHaveTextContent("light/light");

    await userEvent.click(page.getByRole("button", { name: "first set" }));

    // The command's own result is `Component.noop`: the state reaches readers only through onChange.
    await expect.element(text("first ran")).toHaveTextContent("silent");
    await expect.poll(() => history("first")).toBe("light/light dark/dark");
    await expect.poll(() => history("second")).toBe("light/light dark/dark");
    expect(rootScheme()).toBe("dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
  });

  it("changes and persists the preference under a forced scheme while the root stays forced", async () => {
    localStorage.setItem(STORAGE_KEY, "light");
    firstPaint({ forcedColorScheme: "dark" });
    mountReaders(FuseColorScheme.layer({ forcedColorScheme: "dark" }), [{ label: "page", value: "system" }]);
    await expect.element(text("page scheme")).toHaveTextContent("light/dark");
    expect(rootScheme()).toBe("dark");

    await userEvent.click(page.getByRole("button", { name: "page set" }));

    await expect.element(text("page scheme")).toHaveTextContent("system/dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("system");
    expect(rootScheme()).toBe("dark");
  });

  it("suppresses transitions for its write with one nonce'd style, removed afterwards", async () => {
    localStorage.setItem(STORAGE_KEY, "light");
    firstPaint();
    const sample = document.createElement("div");
    sample.style.transition = "color 1s";
    document.body.append(sample);
    const transitionOf = () => getComputedStyle(sample).transitionProperty;
    // Each style added with a nonce, and the sample's transition while that style is in the head.
    const added: Array<{ readonly nonce: string | null; readonly transition: string }> = [];
    const styles: Array<HTMLStyleElement> = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLStyleElement && node.hasAttribute("nonce")) {
            styles.push(node);
            added.push({ nonce: node.getAttribute("nonce"), transition: transitionOf() });
          }
        }
      }
    });
    observer.observe(document.head, { childList: true });
    try {
      expect(transitionOf()).toBe("color");
      mountReaders(FuseColorScheme.layer({ disableTransitionOnChange: true, nonce: "csp" }), [
        { label: "page", value: "dark" },
      ]);
      await expect.element(text("page scheme")).toHaveTextContent("light/light");

      await userEvent.click(page.getByRole("button", { name: "page set" }));

      await expect.element(text("page scheme")).toHaveTextContent("dark/dark");
      expect(rootScheme()).toBe("dark");
      await expect.poll(() => added).toEqual([{ nonce: "csp", transition: "none" }]);
      await expect.poll(() => styles.map((style) => style.isConnected)).toEqual([false]);
      expect(transitionOf()).toBe("color");
    } finally {
      observer.disconnect();
      sample.remove();
    }
  });

  it("writes nothing to the root after its scope closes", async () => {
    await withLightSystem(async () => {
      firstPaint();
      const { stop } = mountReaders(FuseColorScheme.layer(), [{ label: "page", value: "dark" }]);
      await expect.element(text("page scheme")).toHaveTextContent("system/light");

      await stop();
      await flipSystem("dark");

      expect(window.matchMedia(SCHEME_QUERY).matches).toBe(true);
      expect(rootScheme()).toBe("light");
    });
  });
});

describe("FuseColorScheme.onChange", () => {
  it("gives a reader every state from its attachment when a sibling sets the scheme before it starts", async () => {
    await withLightSystem(async () => {
      localStorage.setItem(STORAGE_KEY, "light");
      firstPaint();
      // The first reader answers its first state with a set, before its sibling's start has run.
      // The sibling answers the same state with a set while system still waits in its queue.
      mountReaders(FuseColorScheme.layer(), [
        { label: "first", value: "dark", answer: { on: "light", set: "system" } },
        { label: "second", value: "dark", answer: { on: "light", set: "dark" } },
      ]);

      await expect.poll(() => history("first")).toBe("light/light system/light dark/dark");
      await expect.poll(() => history("second")).toBe("light/light system/light dark/dark");
      expect(rootScheme()).toBe("dark");
    });
  });

  it("gives a reader mounted during delivery its current state exactly once, and the other readers every state in order", async () => {
    await withLightSystem(async () => {
      localStorage.setItem(STORAGE_KEY, "light");
      firstPaint();
      // The first reader answers dark with a set to system. The second tells the page to start its
      // own onChange when it receives dark, which is before system reaches anyone.
      mountReaders(FuseColorScheme.layer(), [
        { label: "first", value: "dark", answer: { on: "dark", set: "system" } },
        { label: "second", value: "dark", tell: "dark" },
      ]);
      await expect.poll(() => history("first")).toBe("light/light");
      await expect.poll(() => history("second")).toBe("light/light");

      localStorage.setItem(STORAGE_KEY, "dark");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          oldValue: "light",
          newValue: "dark",
          storageArea: localStorage,
        })
      );

      await expect.poll(() => history("first")).toBe("light/light dark/dark system/light");
      await expect.poll(() => history("second")).toBe("light/light dark/dark system/light");
      await expect.poll(() => history("parent")).toBe("system/light");
      expect(rootScheme()).toBe("light");
    });
  });
});

describe("FuseColorScheme without the layer", () => {
  it("warns once in development and sends readers nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    localStorage.setItem(STORAGE_KEY, "light");
    firstPaint();
    mountReaders(undefined, [
      { label: "first", value: "dark" },
      { label: "second", value: "dark" },
    ]);
    await expect.poll(() => warn.mock.calls.length).toBe(1);

    await userEvent.click(page.getByRole("button", { name: "first set" }));
    await expect.element(text("first ran")).toHaveTextContent("silent");

    expect(warn).toHaveBeenCalledOnce();
    const warning: unknown = warn.mock.calls[0]?.[0];
    expect(warning).toContain("FuseColorScheme.layer()");
    expect(warning).toContain("Layer.provide");
    expect(rootScheme()).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
    await expect.element(text("first scheme")).toHaveTextContent("system/pending");
    await expect.poll(() => history("first")).toBe("");
    await expect.poll(() => history("second")).toBe("");
  });
});
