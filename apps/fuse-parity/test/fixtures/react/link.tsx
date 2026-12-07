import { Link } from "@elmeragroup/fuse/link";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/link.ts` draws.

/**
 * Renders React Fuse's Fuse's Link as `mountLink` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderLinkOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <p>
      Read <Link href="#help">the invoice help articles</Link>, see the{" "}
      <Link href="#terms" underline="hover" variant="primary">
        terms
      </Link>{" "}
      or{" "}
      <Link href="#failed" variant="error" weight="bold">
        the failed payment
      </Link>
      .
    </p>,
    theme
  );
