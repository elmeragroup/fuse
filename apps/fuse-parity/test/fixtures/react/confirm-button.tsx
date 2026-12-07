import { ConfirmButton } from "@elmeragroup/fuse/confirm-button";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the ConfirmButton of `../effect/confirm-button.ts`.

/**
 * Renders React Fuse's destructive ConfirmButton at rest, named "Delete", as `mountConfirmButton`
 * draws the adapter's. A press arms it.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderConfirmButtonOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <ConfirmButton variant="destructive" armedChildren="Confirm delete" onConfirm={() => undefined}>
        Delete
      </ConfirmButton>
    </div>,
    theme
  );
