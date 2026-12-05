import { Span } from "@elmeragroup/fuse/span";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/span.ts` draws.

/**
 * Renders React Fuse's Fuse's Span as `mountSpan` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSpanOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Span>Inline note</Span>
      <Span size="lg" variant="primary">
        Large note
      </Span>
      <div className="w-24">
        <Span truncate>A note too long for its box</Span>
      </div>
    </div>,
    theme
  );
