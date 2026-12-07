// React Fuse drawing what the Effect UI fixture in `effect/badge.ts` draws, as the oracle for
// elements and looks.
import { Badge } from "@elmeragroup/fuse/badge";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

/**
 * Renders React Fuse's badges, as `mountBadges` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderBadgesOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Badge>Active</Badge>
      <Badge variant="destructive" size="sm">
        Overdue
      </Badge>
      <Badge variant="soft-success">Paid</Badge>
      <Badge variant="outline-info" size="lg">
        Scheduled
      </Badge>
    </div>,
    theme
  );
