import { Loader } from "@elmeragroup/fuse/loader";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing what `../effect/loader.ts` draws.

/**
 * Renders React Fuse's Fuse's Loader as `mountLoader` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderLoaderOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      <Loader aria-label="Laster" />
      <Loader size="medium" label="Henter ordrer" />
      <LocaleProvider locale="en-US">
        <Loader size="large" />
      </LocaleProvider>
    </div>,
    theme
  );
