import { Code } from "@elmeragroup/fuse/code";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { CODE_SNIPPET } from "../effect/code-snippet";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/code.ts` draws.

/**
 * Renders React Fuse's Fuse's Code as `mountCode` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCodeOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div className="bg-card">
      <Code code={CODE_SNIPPET} aria-label="Order snippet" />
      <Code code="const unnamed = true;" />
    </div>,
    theme
  );
