import type { CSSProperties } from "react";

import { beforeEach, describe, expect, it, onTestFinished } from "vitest";

import { themeSlug } from "@elmeragroup/fuse-core/theme/theme-input";

import "../../dist/styles.css";
import "../../dist/themes.css";
import { computedColor } from "../../test/assert-invalid-ring";
import { render } from "../../test/browser-render";
import { guenPrivate } from "../../test/theme-fixtures";
import {
  cssVarColor,
  fkasPrivate,
  guenBranded,
  roleNamed,
  snapshotDocumentTheme,
  stampDocumentTheme,
} from "../../test/themed-browser-render";
import { ThemeScope } from "./theme-scope";

/** The host's error pair, apart from every composed value. */
const HOST_ERROR = "oklch(0.5 0.2 300)";
const HOST_ERROR_FOREGROUND = "oklch(0.9 0.05 120)";

/** The host's override of the error pair on the scope element itself. */
const HOST_STYLE: CSSProperties = {
  "--error": HOST_ERROR,
  "--error-foreground": HOST_ERROR_FOREGROUND,
};

describe("aliases in a nested theme scope", () => {
  beforeEach(() => {
    onTestFinished(snapshotDocumentTheme());
  });

  // Unit under test: the keys a theme rule of `themes.css` declares on the scope element.
  // Oracle: the host's own colors. `--destructive` defaults to `var(--error)`, and a `var()`
  // resolves on the element that declares it, so the pair follows the scope's override only when
  // the scope's rule restates it.
  it("resolves the destructive pair against an error pair the host sets on the scope", () => {
    const { rerender } = render(null);
    for (const scheme of ["light", "dark"] as const) {
      stampDocumentTheme(fkasPrivate, scheme);
      for (const theme of [guenPrivate, guenBranded]) {
        rerender(
          <ThemeScope theme={theme} style={HOST_STYLE}>
            <div role="group" aria-label="Probe" />
          </ThemeScope>
        );
        const host = roleNamed("group", "Probe");
        const context = `${scheme} ${themeSlug(theme)}`;
        expect
          .soft(cssVarColor(host, "--destructive"), `${context} destructive`)
          .toBe(computedColor(host, HOST_ERROR));
        expect
          .soft(cssVarColor(host, "--destructive-foreground"), `${context} destructive-foreground`)
          .toBe(computedColor(host, HOST_ERROR_FOREGROUND));
      }
    }
  });
});
