import { Button } from "@elmeragroup/fuse/button";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the pending Button of `../effect/button.ts`.

/**
 * Renders React Fuse's pending Button named "Saving", as `mountPendingButton` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderPendingButtonOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Button isPending>Saving</Button>
    </div>,
    theme
  );
