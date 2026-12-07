import { useState } from "react";
import type { ReactElement } from "react";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Toggle } from "@elmeragroup/fuse/toggle";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { ToggleFixtureOptions } from "../effect/toggle";
import { renderIn } from "../render-in";

// React Fuse drawing the toggle of `../effect/toggle.ts`.

function ToggleOracle(options: ToggleFixtureOptions): ReactElement {
  const [pressed, setPressed] = useState(options.pressed);
  return (
    <Toggle
      pressed={pressed}
      onPressedChange={setPressed}
      disabled={options.disabled}
      variant={options.variant}>
      Bold
    </Toggle>
  );
}

/**
 * Renders React Fuse's Toggle, as `mountToggle` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderToggleOracle = (options: ToggleFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<ToggleOracle {...options} />, theme);
