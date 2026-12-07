import { useState } from "react";
import type { ReactElement } from "react";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TOGGLE_GROUP_ITEMS } from "../effect/toggle-group";
import type { ToggleGroupFixtureOptions } from "../effect/toggle-group";
import { renderIn } from "../render-in";

// React Fuse drawing the toggle group of `../effect/toggle-group.ts`.

function ToggleGroupOracle(options: ToggleGroupFixtureOptions): ReactElement {
  const [value, setValue] = useState<ReadonlyArray<string>>(options.value);
  return (
    <ToggleGroup.Root
      aria-label="Align"
      value={[...value]}
      onValueChange={setValue}
      spacing={options.spacing}
      variant={options.variant ?? undefined}
      orientation={options.orientation}
      multiple={options.multiple}>
      {TOGGLE_GROUP_ITEMS.map((item) => (
        <ToggleGroup.Item key={item} value={item}>
          {item}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

/**
 * Renders React Fuse's ToggleGroup, as `mountToggleGroup` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderToggleGroupOracle = (
  options: ToggleGroupFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<ToggleGroupOracle {...options} />, theme);
