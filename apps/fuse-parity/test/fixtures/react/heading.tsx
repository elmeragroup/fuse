import { Heading } from "@elmeragroup/fuse/heading";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/heading.ts` draws.

/**
 * Renders React Fuse's Fuse's Heading as `mountHeading` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderHeadingOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Heading level={1}>Order overview</Heading>
      <Heading>Details</Heading>
      <Heading level={3} size="sm" font="semi-bold">
        Usage
      </Heading>
      <Heading level={4} uppercase variant="muted">
        Period
      </Heading>
    </div>,
    theme
  );
