import type { ReactElement } from "react";

import { Separator } from "@elmeragroup/fuse/separator";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { separatorBox } from "../effect/separator";
import type { SeparatorFixtureOptions } from "../effect/separator";
import { renderIn } from "../render-in";

// React Fuse drawing the separator of `../effect/separator.ts`.

/** Parses the fixture's inline style into React's style object. */
const styleOf = (css: string): Record<string, string> =>
  Object.fromEntries(
    css.split(";").map((rule) => {
      const [name = "", value = ""] = rule.split(":");
      return [name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value];
    })
  );

function SeparatorOracle(options: SeparatorFixtureOptions): ReactElement {
  return (
    <div style={styleOf(separatorBox(options.orientation))}>
      <span>Docs</span>
      <Separator orientation={options.orientation} />
      <span>Blog</span>
    </div>
  );
}

/**
 * Renders React Fuse's Separator, as `mountSeparator` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSeparatorOracle = (options: SeparatorFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SeparatorOracle {...options} />, theme);
