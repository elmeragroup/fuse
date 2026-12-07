import type { ReactElement } from "react";

import { ThemeScope } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { render } from "../../../../packages/fuse/test/browser-render-core";

// React Fuse drawing what each Effect UI fixture draws, as the oracle for behavior, elements and looks.
// Each family in `react/` renders under a ThemeScope, fkas/private unless a case names another theme,
// as Fuse's own browser suites do.

/**
 * Renders a React Fuse oracle under a ThemeScope.
 *
 * @param node - The oracle.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export function renderIn(node: ReactElement, theme: ThemeInput) {
  return render(<ThemeScope theme={theme}>{node}</ThemeScope>);
}
