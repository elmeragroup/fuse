import { afterEach, describe, expect, it, vi } from "vitest";

import { createBrowserColorSchemePlatform } from "@elmeragroup/fuse-core/dom/color-scheme-browser-platform";
import { createColorSchemeRuntime } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";
import type { ColorSchemeRuntime } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";

import { DEFAULT_BOOTSTRAP_MANIFEST } from "../../test/color-scheme-contract";
import { createMemoryColorSchemePlatform } from "../../test/memory-color-scheme-platform";
import type { MemoryColorSchemePlatform, MemoryPlatformInit } from "../../test/memory-color-scheme-platform";

// Unit under test: createBrowserColorSchemePlatform over the memory host's window-shaped
// face, which models modern, legacy, missing and throwing platform APIs. Expectations are
// literal outcomes: what the port returns or delivers, and the memory host's own records.

const KEY = "elmera-color-scheme";

function adapt(init: MemoryPlatformInit = {}) {
  const memory = createMemoryColorSchemePlatform(init);
  return { memory, browser: createBrowserColorSchemePlatform(memory.host) };
}

function recordStorage(subscribe: (onChange: (value: string | null) => void) => () => void) {
  const delivered: Array<string | null> = [];
  const unsubscribe = subscribe((value) => {
    delivered.push(value);
  });
  return { delivered, unsubscribe };
}

describe("browser adapter root", () => {
  it("reads and writes data-theme on the document element", () => {
    const { memory, browser } = adapt({ root: "light" });

    expect(browser.root.read()).toBe("light");
    browser.root.write("dark", undefined);

    expect(memory.state.root).toBe("dark");
    expect(memory.state.rootWrites).toEqual([{ value: "dark", transition: undefined }]);
  });

  it("still writes when the host cannot build the transition-suppression style", () => {
    const { memory, browser } = adapt({ root: "light" });

    browser.root.write("dark", { nonce: "csp" });

    expect(memory.state.root).toBe("dark");
    expect(memory.state.createdElements).toEqual(["style"]);
  });

  it("is inert over a host without a document", () => {
    const browser = createBrowserColorSchemePlatform({
      getComputedStyle: () => undefined,
      setTimeout: () => undefined,
    });

    expect(browser.root.read()).toBeNull();
    expect(() => {
      browser.root.write("dark", { nonce: undefined });
    }).not.toThrow();
  });
});

describe("browser adapter storage", () => {
  it("reads and writes the local area", () => {
    const { memory, browser } = adapt({ stored: { [KEY]: "dark" } });

    expect(browser.storage.read(KEY)).toBe("dark");
    browser.storage.write(KEY, "light");

    expect(memory.state.stored).toEqual({ [KEY]: "light" });
  });

  it("reads null, drops writes and ignores events when the localStorage getter throws", () => {
    const { memory, browser } = adapt({ stored: { [KEY]: "dark" }, storage: "blocked" });
    const { delivered } = recordStorage((onChange) => browser.storage.subscribe(KEY, onChange));

    expect(browser.storage.read(KEY)).toBeNull();
    expect(() => {
      browser.storage.write(KEY, "light");
    }).not.toThrow();
    memory.control.remoteWrite(KEY, "light");

    expect(delivered).toEqual([]);
    expect(memory.state.storageWrites).toEqual([]);
  });

  it("swallows a quota failure on write", () => {
    const { memory, browser } = adapt({ stored: { [KEY]: "dark" }, storage: "read-only" });

    expect(() => {
      browser.storage.write(KEY, "light");
    }).not.toThrow();

    expect(memory.state.storageWrites).toEqual([{ key: KEY, value: "light", accepted: false }]);
    expect(memory.state.stored).toEqual({ [KEY]: "dark" });
  });

  it("delivers a change to the key and a whole-area clear as null", () => {
    const { memory, browser } = adapt();
    const { delivered } = recordStorage((onChange) => browser.storage.subscribe(KEY, onChange));

    memory.control.remoteWrite(KEY, "dark");
    memory.control.remoteClear();

    expect(delivered).toEqual(["dark", null]);
  });

  it.each<{ name: string; event: (memory: MemoryColorSchemePlatform) => void }>([
    { name: "an unrelated key", event: (memory) => memory.control.remoteWrite("other-key", "dark", "local") },
    {
      name: "the session area reusing the key",
      event: (memory) => memory.control.remoteWrite(KEY, "dark", "session"),
    },
    { name: "a null storage area", event: (memory) => memory.control.remoteWrite(KEY, "dark", "none") },
    { name: "a session-area clear", event: (memory) => memory.control.remoteClear("session") },
  ])("ignores an event from $name", ({ event }) => {
    const { memory, browser } = adapt();
    const { delivered } = recordStorage((onChange) => browser.storage.subscribe(KEY, onChange));

    event(memory);

    expect(delivered).toEqual([]);
  });

  it("unsubscribes idempotently", () => {
    const { memory, browser } = adapt();
    const { delivered, unsubscribe } = recordStorage((onChange) => browser.storage.subscribe(KEY, onChange));
    expect(memory.state.activeSubscriptions.storage).toBe(1);

    unsubscribe();
    unsubscribe();
    memory.control.remoteWrite(KEY, "dark");

    expect(delivered).toEqual([]);
    expect(memory.state.activeSubscriptions.storage).toBe(0);
  });
});

describe("browser adapter media", () => {
  it.each(["modern", "legacy"] as const)("subscribes through the %s MediaQueryList API", (media) => {
    const { memory, browser } = adapt({ prefersDark: false, media });
    const flips: boolean[] = [];

    const unsubscribe = browser.media.subscribe(() => {
      flips.push(browser.media.matches());
    });
    expect(memory.state.activeSubscriptions.media).toBe(1);
    memory.control.setPrefersDark(true);
    unsubscribe();
    unsubscribe();
    memory.control.setPrefersDark(false);

    expect(flips).toEqual([true]);
    expect(memory.state.activeSubscriptions.media).toBe(0);
  });

  it.each(["missing", "throwing"] as const)(
    "reports no match and no subscription when matchMedia is %s",
    (media) => {
      const { memory, browser } = adapt({ prefersDark: true, media });
      const flips: boolean[] = [];

      const unsubscribe = browser.media.subscribe(() => {
        flips.push(true);
      });
      memory.control.setPrefersDark(false);

      expect(browser.media.matches()).toBe(false);
      expect(flips).toEqual([]);
      expect(memory.state.activeSubscriptions.media).toBe(0);
      expect(unsubscribe).not.toThrow();
    }
  );
});

// Unit under test: the count of connected runtimes per document, which the runtime's `connect`
// keeps through the adapter. Each runtime here is what one `ThemeProvider` root or one
// `FuseColorScheme.layer` builds. The oracles are the console warnings, against a message written
// by hand here, and the memory host's count of attached listeners.
describe("connected runtimes on one document", () => {
  const SEVERAL_RUNTIMES_MESSAGE =
    "Fuse found two color-scheme runtimes on this document. Each can overwrite the other's `data-theme`. " +
    "Use one top-level `ThemeProvider` in React or one `FuseColorScheme.layer()` in Effect UI.";

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function runtimeOver(memory: MemoryColorSchemePlatform): ColorSchemeRuntime {
    return createColorSchemeRuntime(
      { ...DEFAULT_BOOTSTRAP_MANIFEST, disableTransitionOnChange: false, nonce: undefined },
      createBrowserColorSchemePlatform(memory.host)
    );
  }

  it("warns once in a document's life, however many runtimes overlap or come back", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const memory = createMemoryColorSchemePlatform();

    const disconnects = [runtimeOver(memory).connect()];
    expect(warn).toHaveBeenCalledTimes(0);
    disconnects.push(runtimeOver(memory).connect(), runtimeOver(memory).connect());
    expect(warn.mock.calls).toEqual([[SEVERAL_RUNTIMES_MESSAGE]]);

    for (const disconnect of disconnects) disconnect();
    runtimeOver(memory).connect();
    runtimeOver(memory).connect();

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("stays silent about overlapping runtimes in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const memory = createMemoryColorSchemePlatform();

    runtimeOver(memory).connect();
    runtimeOver(memory).connect();

    expect(warn).toHaveBeenCalledTimes(0);
  });

  it("stays silent for a remount, a replacement and a runtime on another document", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const memory = createMemoryColorSchemePlatform();
    const first = runtimeOver(memory);

    // React StrictMode mounts, unmounts and mounts again.
    first.connect()();
    // A second connect with no disconnect replaces the first.
    first.connect();
    const disconnect = first.connect();
    runtimeOver(createMemoryColorSchemePlatform()).connect();
    disconnect();
    runtimeOver(memory).connect();

    expect(warn).toHaveBeenCalledTimes(0);
  });

  it("counts a registration out once, however often its release runs", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { browser } = adapt();

    const release = browser.root.registerRuntime();
    release();
    release();
    browser.root.registerRuntime();
    expect(warn).toHaveBeenCalledTimes(0);
    browser.root.registerRuntime();

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("connects the second runtime, and lets it disconnect, where console.warn throws", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.spyOn(console, "warn").mockImplementation(() => {
      throw new Error("This harness fails a test that warns.");
    });
    const memory = createMemoryColorSchemePlatform();
    runtimeOver(memory).connect();
    const second = runtimeOver(memory);
    let disconnect: (() => void) | undefined;

    expect(() => {
      disconnect = second.connect();
    }).not.toThrow();
    expect(memory.state.activeSubscriptions).toEqual({ storage: 2, media: 2 });
    disconnect?.();

    expect(memory.state.activeSubscriptions).toEqual({ storage: 1, media: 1 });
  });

  it("connects a runtime where the page has no `process` global", () => {
    const memory = createMemoryColorSchemePlatform({ prefersDark: true });
    const runtime = runtimeOver(memory);
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "process");
    if (descriptor === undefined) throw new Error("The unit project runs on Node, which defines `process`.");
    let outcome: { root: string | null; storage: number } | { thrown: unknown };

    // A browser build whose bundler leaves `process.env.NODE_ENV` alone has no such global. It is
    // gone only for the connect and the disconnect, because Vitest reads it too.
    Reflect.deleteProperty(globalThis, "process");
    try {
      const disconnect = runtime.connect();
      const root = memory.state.root;
      disconnect();
      outcome = { root, storage: memory.state.activeSubscriptions.storage };
    } catch (thrown) {
      outcome = { thrown };
    } finally {
      Object.defineProperty(globalThis, "process", descriptor);
    }

    expect(outcome).toEqual({ root: "dark", storage: 0 });
  });
});
