import { Text } from "@elmeragroup/fuse/text";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/text.ts` draws.

/**
 * Renders React Fuse's Fuse's Text as `mountText` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Text>
        Your invoice for March is ready. It covers the meter readings from the first to the last day.
      </Text>
      <Text size="sm" variant="muted">
        Due on the 20th.
      </Text>
      <Text elementType="span" variant="destructive" weight="bold">
        Payment failed
      </Text>
    </div>,
    theme
  );
