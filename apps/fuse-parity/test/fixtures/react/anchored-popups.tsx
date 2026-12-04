import type { ReactElement } from "react";

import { Popover } from "@elmeragroup/fuse/popover";
import { PopoverInfoButton } from "@elmeragroup/fuse/popover-info-button";
import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Tooltip } from "@elmeragroup/fuse/tooltip";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { INFO_EXPLAINER } from "../effect/anchored-popups";
import type { PopoverFixtureOptions } from "../effect/anchored-popups";
import { renderIn } from "../render-in";

// React Fuse drawing the popover, tooltip and PopoverInfoButton of `../effect/anchored-popups.ts`.

function PopoverOracle(options: PopoverFixtureOptions): ReactElement {
  return (
    <Popover.Root>
      {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
      <div>
        <Popover.Trigger>Details</Popover.Trigger>
      </div>
      <Popover.Content showArrow={options.showArrow}>
        <Popover.Header>
          <Popover.Title>Dimensions</Popover.Title>
          <Popover.Description>Set the dimensions for the layer.</Popover.Description>
        </Popover.Header>
      </Popover.Content>
    </Popover.Root>
  );
}

/**
 * Renders React Fuse's Popover, as `mountPopover` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderPopoverOracle = (options: PopoverFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<PopoverOracle {...options} />, theme);

/**
 * Renders React Fuse's Tooltip, open from the start, as `mountTooltip` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderTooltipOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <Tooltip.Root open>
      {/* The Effect fixture's view wraps its trigger in a <div>, 48px down. */}
      <div style={{ paddingTop: 48 }}>
        <Tooltip.Trigger>Hint</Tooltip.Trigger>
      </div>
      <Tooltip.Content>Add to library</Tooltip.Content>
    </Tooltip.Root>,
    theme
  );

/**
 * Renders React Fuse's PopoverInfoButton in en-US, as `mountPopoverInfoButton` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderPopoverInfoButtonOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    withLocale(
      "en-US",
      <div style={{ paddingTop: 48 }}>
        <PopoverInfoButton>{INFO_EXPLAINER}</PopoverInfoButton>
      </div>
    ),
    theme
  );
