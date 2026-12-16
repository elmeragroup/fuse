import { describe, expect, it } from "vitest";

import { resolveThemeCatalog } from "@elmeragroup/fuse/theme-catalog";

import { buildStudioSeeds } from "../../src/studio/generate/seeds";
import {
  FONT_VARIABLES,
  FOREGROUND_PAIRS,
  LIGHT_ONLY_TOKENS,
  STUDIO_SECTIONS,
  STUDIO_TOKEN_NAMES,
  TOKEN_TABLE,
  sectionTokens,
} from "../../src/studio/lib/tokens";

const catalog = resolveThemeCatalog();
// The contract's own list: every theme's tokens record holds `TOKEN_NAMES`, in order.
const [firstTheme] = catalog.themes;
const CONTRACT_NAMES = Object.keys(firstTheme.schemes.light.tokens);
const CONTRACT_TOKENS = firstTheme.schemes.light.tokens;

describe("TOKEN_TABLE", () => {
  it("lists every contract token once, in contract order, then the font variables", () => {
    expect(STUDIO_TOKEN_NAMES).toEqual([...CONTRACT_NAMES, "font-sans", "font-heading"]);
  });

  it("files every token under a section the inspector shows", () => {
    const filed = STUDIO_SECTIONS.flatMap((section) => sectionTokens(section.id));
    expect(filed.toSorted()).toEqual([...CONTRACT_NAMES, ...FONT_VARIABLES].toSorted());
  });

  it("gives each token the kind the contract gives it, and the font variables a font stack", () => {
    for (const [name, entry] of Object.entries(CONTRACT_TOKENS)) {
      expect(TOKEN_TABLE[entry.name].kind, name).toBe(entry.kind);
    }
    for (const name of FONT_VARIABLES) {
      expect(TOKEN_TABLE[name].kind, name).toBe("fontFamily");
    }
  });
});

describe("LIGHT_ONLY_TOKENS", () => {
  it("names the keys a dark palette keeps from light, which declare one value in both schemes", () => {
    expect([...LIGHT_ONLY_TOKENS].toSorted()).toEqual(
      [
        "card-border",
        "card-section-divider",
        "card-shadow",
        "button-outline",
        "selection-border",
        "selection-checked-border",
        "selection-divider",
        "selection-checked-divider",
        "selection-disabled-background",
        "selection-disabled-hatch",
        "selection-disabled-foreground",
        "toggle-pressed",
        "toggle-pressed-foreground",
        // The brand ramps hold one value per brand and segment in both schemes.
        "brand-neutral-50",
        "brand-neutral-100",
        "brand-neutral-200",
        "brand-neutral-300",
        "brand-neutral-400",
        "brand-neutral-500",
        "brand-neutral-600",
        "brand-neutral-700",
        "brand-neutral-800",
        "brand-neutral-900",
        "brand-neutral-950",
        "brand-1-50",
        "brand-1-100",
        "brand-1-200",
        "brand-1-300",
        "brand-1-400",
        "brand-1-500",
        "brand-1-600",
        "brand-1-700",
        "brand-1-800",
        "brand-1-900",
        "brand-1-950",
        "brand-2-50",
        "brand-2-100",
        "brand-2-200",
        "brand-2-300",
        "brand-2-400",
        "brand-2-500",
        "brand-2-600",
        "brand-2-700",
        "brand-2-800",
        "brand-2-900",
        "brand-2-950",
        "radius",
        "radius-button",
        "radius-field",
        "radius-step",
        "button-outline-width",
        "selection-title-weight",
        "heading-1-size",
        "heading-1-leading",
        "heading-1-weight",
        "heading-2-size",
        "heading-2-leading",
        "heading-2-weight",
        "heading-3-size",
        "heading-3-leading",
        "heading-3-weight",
        "heading-4-size",
        "heading-4-leading",
        "heading-4-weight",
        "heading-5-size",
        "heading-5-leading",
        "heading-5-weight",
        "heading-6-size",
        "heading-6-leading",
        "heading-6-weight",
        "font-heading",
      ].toSorted()
    );
    // The seeds hold what each scheme declares: the theme rules' tokens, and the docs' fonts.
    for (const seed of buildStudioSeeds(catalog)) {
      for (const name of LIGHT_ONLY_TOKENS) {
        expect(seed.dark[name].css, `${seed.slug} ${name}`).toBe(seed.light[name].css);
      }
    }
  });
});

describe("FOREGROUND_PAIRS", () => {
  it("pairs every text-grade surface with its foreground", () => {
    expect(FOREGROUND_PAIRS).toEqual([
      { surface: "background", foreground: "foreground" },
      { surface: "card", foreground: "card-foreground" },
      { surface: "card-soft", foreground: "card-soft-foreground" },
      { surface: "popover", foreground: "popover-foreground" },
      { surface: "dialog", foreground: "dialog-foreground" },
      { surface: "panel", foreground: "panel-foreground" },
      { surface: "muted", foreground: "muted-foreground" },
      { surface: "accent", foreground: "accent-foreground" },
      { surface: "primary", foreground: "primary-foreground" },
      { surface: "primary-soft", foreground: "primary-soft-foreground" },
      { surface: "secondary", foreground: "secondary-foreground" },
      { surface: "secondary-soft", foreground: "secondary-soft-foreground" },
      { surface: "brand", foreground: "brand-foreground" },
      { surface: "error", foreground: "error-foreground" },
      { surface: "error-soft", foreground: "error-soft-foreground" },
      { surface: "info", foreground: "info-foreground" },
      { surface: "info-soft", foreground: "info-soft-foreground" },
      { surface: "success", foreground: "success-foreground" },
      { surface: "success-soft", foreground: "success-soft-foreground" },
      { surface: "warning", foreground: "warning-foreground" },
      { surface: "warning-soft", foreground: "warning-soft-foreground" },
      { surface: "destructive", foreground: "destructive-foreground" },
      { surface: "toggle-pressed", foreground: "toggle-pressed-foreground" },
      { surface: "sidebar", foreground: "sidebar-foreground" },
      { surface: "sidebar-accent", foreground: "sidebar-accent-foreground" },
      { surface: "sidebar-brand", foreground: "sidebar-brand-foreground" },
      { surface: "right-panel", foreground: "right-panel-foreground" },
      { surface: "chart-1", foreground: "chart-1-foreground" },
      { surface: "chart-2", foreground: "chart-2-foreground" },
      { surface: "chart-3", foreground: "chart-3-foreground" },
      { surface: "chart-4", foreground: "chart-4-foreground" },
      { surface: "chart-5", foreground: "chart-5-foreground" },
      { surface: "chart-6", foreground: "chart-6-foreground" },
      { surface: "chart-7", foreground: "chart-7-foreground" },
      { surface: "chart-8", foreground: "chart-8-foreground" },
      { surface: "chart-other", foreground: "chart-other-foreground" },
    ]);
  });
});
