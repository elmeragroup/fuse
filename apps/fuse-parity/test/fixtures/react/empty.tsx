import { Empty } from "@elmeragroup/fuse/empty";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/empty.ts` draws.

/**
 * Renders React Fuse's Fuse's Empty as `mountEmpty` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderEmptyOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <Empty.Root variant="outline">
      <Empty.Header>
        <Empty.Media variant="icon">0</Empty.Media>
        <Empty.Title>No orders yet</Empty.Title>
        <Empty.Description>Orders you create will show up here.</Empty.Description>
      </Empty.Header>
      <Empty.Content>
        <button type="button">Create order</button>
      </Empty.Content>
    </Empty.Root>,
    theme
  );
