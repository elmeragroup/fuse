import { afterEach, describe, expect, it } from "vitest";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { colorSchemeScriptSource } from "../src/theme";

// Unit under test: the first-paint color scheme script a host inlines from `fuse-effect/theme`.
// Oracle: the contract React Fuse's `ColorSchemeScript` documents: a stored preference wins over
// the default, a forced scheme wins over both, and `system` resolves against the media query.

const STORAGE_KEY = "elmera-color-scheme";

/** Runs the script as an inline `<script>` in `<head>` would, and reads what it stamped. */
function run(source: string): string | null {
  const script = document.createElement("script");
  script.textContent = source;
  document.head.append(script);
  script.remove();
  return document.documentElement.getAttribute("data-theme");
}

afterEach(async ({ task }) => {
  await saveFailure(task);
  localStorage.removeItem(STORAGE_KEY);
  document.documentElement.removeAttribute("data-theme");
  Reflect.deleteProperty(globalThis, "__ELMERA_COLOR_SCHEME_BOOTSTRAP__");
});

describe("colorSchemeScriptSource", () => {
  it("stamps the stored preference over the default", () => {
    localStorage.setItem(STORAGE_KEY, "dark");
    expect(run(colorSchemeScriptSource({ defaultColorScheme: "light" }))).toBe("dark");
  });

  it("stamps a forced scheme over the stored preference", () => {
    localStorage.setItem(STORAGE_KEY, "dark");
    expect(run(colorSchemeScriptSource({ forcedColorScheme: "light" }))).toBe("light");
  });

  it("resolves system against the media query, and to light with system disabled", () => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    expect(run(colorSchemeScriptSource())).toBe(dark);
    expect(run(colorSchemeScriptSource({ enableSystem: false }))).toBe("light");
  });

  it("reads a host's own storage key", () => {
    localStorage.setItem("site-scheme", "dark");
    expect(run(colorSchemeScriptSource({ storageKey: "site-scheme", defaultColorScheme: "light" }))).toBe(
      "dark"
    );
    localStorage.removeItem("site-scheme");
  });
});
