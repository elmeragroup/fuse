import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Popover } from "@elmeragroup/fuse/popover";
import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";
import { Toolbar } from "@elmeragroup/fuse/toolbar";
import { Tooltip } from "@elmeragroup/fuse/tooltip";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { ToolbarFixtureOptions } from "../effect/toolbar";
import { renderIn } from "../render-in";

// React Fuse drawing the toolbar of `../effect/toolbar.ts`.

function ToolbarOracle(options: ToolbarFixtureOptions): ReactElement {
  return (
    <Toolbar.Root aria-label="Editor" orientation={options.orientation} disabled={options.disabled}>
      <Toolbar.Group aria-label="Format">
        <Toolbar.Button render={<Button variant="ghost" size="sm" />}>Bold</Toolbar.Button>
        <Toolbar.Button render={<Button variant="ghost" size="sm" />}>Italic</Toolbar.Button>
      </Toolbar.Group>
      <Toolbar.Separator />
      <Toolbar.Button>Share</Toolbar.Button>
      <Toolbar.Link href="#help">Help</Toolbar.Link>
    </Toolbar.Root>
  );
}

/**
 * Renders React Fuse's Toolbar, as `mountToolbar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderToolbarOracle = (options: ToolbarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<ToolbarOracle {...options} />, theme);

function ComposedToolbarOracle(): ReactElement {
  return (
    <Tooltip.Provider>
      <Toolbar.Root aria-label="Editor">
        <ToggleGroup.Root aria-label="Alignment" defaultValue={["left"]}>
          <ToggleGroup.Item value="left">Left</ToggleGroup.Item>
          <ToggleGroup.Item value="right">Right</ToggleGroup.Item>
        </ToggleGroup.Root>
        <Toolbar.Separator />
        <Popover.Root>
          <Toolbar.Button render={<Popover.Trigger render={<Button variant="ghost" size="sm" />} />}>
            Insert
          </Toolbar.Button>
        </Popover.Root>
        <Tooltip.Root>
          <Tooltip.Trigger render={<Toolbar.Button render={<Button variant="ghost" size="sm" />} />}>
            Clear
          </Tooltip.Trigger>
          <Tooltip.Content>Clear formatting</Tooltip.Content>
        </Tooltip.Root>
      </Toolbar.Root>
    </Tooltip.Provider>
  );
}

/**
 * Renders React Fuse's Toolbar composing a ToggleGroup, a Popover trigger and a Tooltip trigger, as
 * `mountComposedToolbar` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderComposedToolbarOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(<ComposedToolbarOracle />, theme);
