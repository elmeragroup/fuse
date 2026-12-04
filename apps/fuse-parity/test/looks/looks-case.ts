import { expect, vi } from "vitest";
import { commands } from "vitest/browser";

import type { ThemeInput } from "@elmeragroup/fuse/theme";

// Row C's registry. Each component adds `cases/<component>.ts` exporting `looks`, a `LooksModule`;
// `looks.capture.tsx` gathers them with `import.meta.glob` and runs every case in each sheet, theme
// and density, so a new component edits no shared list.

/** The stylesheets row C draws each case with. */
export type SheetName = "tailwind" | "standalone";

/** The renderer a shot shows. */
export type Side = "react" | "effect";

/**
 * A case drawn in two columns side by side, React Fuse's left and Effect UI's right, and shot once
 * each.
 */
export type ColumnsCase = {
  readonly _tag: "columns";
  /** The row's name after the matrix prefix, such as `switch-on`. */
  readonly name: string;
  /** Draws both sides into their columns and returns what disposes both. */
  readonly draw: (react: HTMLElement, effect: HTMLElement, theme: ThemeInput) => () => Promise<void>;
  /** A selector that matches in each column once its side has drawn. */
  readonly ready: string;
  /** A selector inside each column to shoot, the whole column when empty. */
  readonly subject: string;
  /** Holds both sides to the recipe before the shots, so an unstyled pair cannot pass. */
  readonly check: (sheet: SheetName) => void;
};

/** A shot of one side: the suffix its row adds to the case's name, and the screenshot's path. */
export type Shot = readonly [suffix: string, path: string];

/**
 * A case drawn on the page, one renderer after the other, such as an overlay that fills the frame.
 * Each pair of shots at the same place in the two lists makes one row.
 */
export type PageCase = {
  readonly _tag: "page";
  /** The row's name after the matrix prefix, such as `dialog`. */
  readonly name: string;
  /** Prepares the page before React Fuse's side and returns what undoes it after Effect UI's. */
  readonly setup: () => () => void;
  /** Renders React Fuse's side on the page. */
  readonly oracle: (theme: ThemeInput) => { readonly unmount: () => void };
  /** Mounts Effect UI's side on the page. */
  readonly effect: () => { readonly stop: () => Promise<void> };
  /**
   * Opens the side on the page, holds it to the recipe, and shoots it.
   *
   * @param name - The case's name with the matrix prefix, which each screenshot's path starts with.
   * @param side - The renderer on the page.
   * @returns The shots, in the order their rows go in the table.
   */
  readonly shoot: (name: string, side: Side) => Promise<ReadonlyArray<Shot>>;
};

/** One case of row C. */
export type LooksCase = ColumnsCase | PageCase;

/** What `cases/<component>.ts` exports as `looks`. */
export type LooksModule = {
  /** Where the module's cases run among the others, and so where its rows go. Ties break by path. */
  readonly order: number;
  /** The module's cases, in the order they run. */
  readonly cases: ReadonlyArray<LooksCase>;
};

/**
 * Makes a two-column case.
 *
 * @param options - The case, with no `subject` for the whole column and no `check` for none.
 * @returns The case.
 */
export const columnsCase = (
  options: Omit<ColumnsCase, "_tag" | "subject" | "check"> & Partial<Pick<ColumnsCase, "subject" | "check">>
): ColumnsCase => ({ _tag: "columns", subject: "", check: () => undefined, ...options });

/**
 * Makes a case drawn on the page.
 *
 * @param options - The case, with no `setup` for none.
 * @returns The case.
 */
export const pageCase = (
  options: Omit<PageCase, "_tag" | "setup"> & Partial<Pick<PageCase, "setup">>
): PageCase => ({ _tag: "page", setup: () => () => undefined, ...options });

/**
 * Shoots the element `selector` matches and the whole frame, as rows `name` and `name-frame`.
 *
 * @param selector - The popup or panel to shoot.
 * @param name - The case's name with the matrix prefix.
 * @param side - The renderer on the page.
 * @returns The two shots.
 */
export async function shootWithFrame(
  selector: string,
  name: string,
  side: Side
): Promise<ReadonlyArray<Shot>> {
  return [
    ["", await commands.shoot(selector, `looks/shots/${name}-${side}.png`)],
    ["-frame", await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`)],
  ];
}

/** Parks the pointer and waits for every transition and animation on the page to finish. */
export async function settled(): Promise<void> {
  // A resting pointer would draw a hover face, such as the accordion trigger's underline.
  await commands.parkPointer();
  await vi.waitFor(() => {
    expect(document.querySelector("[data-starting-style], [data-ending-style]")).toBeNull();
  });
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
}
