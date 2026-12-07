import { useState } from "react";
import type { ReactElement } from "react";

import { Collapsible } from "@elmeragroup/fuse/collapsible";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { CollapsibleFixtureOptions } from "../effect/collapsible";
import { renderIn } from "../render-in";

// React Fuse drawing the collapsible of `../effect/collapsible.ts`.

function CollapsibleOracle(options: CollapsibleFixtureOptions): ReactElement {
  const [open, setOpen] = useState(options.open);
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} disabled={options.disabled}>
      <Collapsible.Trigger>Show details</Collapsible.Trigger>
      <Collapsible.Content>Delivery window</Collapsible.Content>
    </Collapsible.Root>
  );
}

/**
 * Renders React Fuse's Collapsible, as `mountCollapsible` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCollapsibleOracle = (
  options: CollapsibleFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<CollapsibleOracle {...options} />, theme);
