import type { ReactElement } from "react";

import { COLOR_TOKENS } from "../generated/token-reference";
import { TokenSwatchList } from "./token-swatch-list";

/**
 * Every colour token a library utility reads, each with its description. The swatches render
 * inside a `ThemeScope` on the header picker's theme, so they paint the values of whichever theme
 * is selected. The generation pass prints the list by its name into the tokens page's twin.
 */
export function ColorTokenList(): ReactElement {
  return <TokenSwatchList tokens={COLOR_TOKENS} />;
}
