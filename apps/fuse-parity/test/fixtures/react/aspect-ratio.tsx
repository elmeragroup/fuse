import { AspectRatio } from "@elmeragroup/fuse/aspect-ratio";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { AspectRatioFixtureOptions } from "../effect/aspect-ratio";
import { renderIn } from "../render-in";

// React Fuse drawing the frame of `../effect/aspect-ratio.ts`.

/**
 * Renders React Fuse's AspectRatio, as `mountAspectRatio` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAspectRatioOracle = (
  options: AspectRatioFixtureOptions,
  theme: ThemeInput = fkasPrivate
) =>
  renderIn(
    <div style={{ width: 160 }}>
      <AspectRatio ratio={options.ratio}>
        <div className="size-full rounded-md bg-muted" />
      </AspectRatio>
    </div>,
    theme
  );
