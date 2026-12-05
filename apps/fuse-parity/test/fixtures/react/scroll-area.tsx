import type { CSSProperties } from "react";

import { ScrollArea } from "@elmeragroup/fuse/scroll-area";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SCROLL_AREA_BOX, SCROLL_AREA_COLUMN, SCROLL_AREA_ROW, scrollAreaRows } from "../effect/scroll-area";
import type { ScrollAreaFixtureOptions } from "../effect/scroll-area";
import { renderIn } from "../render-in";

// React Fuse drawing the area of `../effect/scroll-area.ts`.

/** A declaration list as React's style object, so both renderers write the same inline style. */
const styleOf = (declarations: string): CSSProperties =>
  Object.fromEntries(
    declarations.split(";").map((declaration) => {
      const [name = "", value = ""] = declaration.split(":");
      return [name.replace(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase()), value];
    })
  );

/**
 * Renders React Fuse's ScrollArea, as `mountScrollArea` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderScrollAreaOracle = (options: ScrollAreaFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <ScrollArea.Root type={options.type} orientation={options.orientation} style={styleOf(SCROLL_AREA_BOX)}>
      <div style={styleOf(options.orientation === "horizontal" ? SCROLL_AREA_ROW : SCROLL_AREA_COLUMN)}>
        {scrollAreaRows(options.rows).map((row) => (
          <p key={row}>{row}</p>
        ))}
      </div>
    </ScrollArea.Root>,
    theme
  );
