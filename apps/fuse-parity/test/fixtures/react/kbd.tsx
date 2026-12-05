import { Kbd, KbdGroup } from "@elmeragroup/fuse/kbd";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/kbd.ts` draws.

/**
 * Renders React Fuse's Fuse's Kbd as `mountKbd` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderKbdOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Kbd>Esc</Kbd>{" "}
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </div>,
    theme
  );
