import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { ButtonGroup } from "@elmeragroup/fuse/button-group";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { ButtonGroupFixtureOptions } from "../effect/button-group";
import { renderIn } from "../render-in";

// React Fuse drawing the button group of `../effect/button-group.ts`.

function ButtonGroupOracle({ orientation }: ButtonGroupFixtureOptions): ReactElement {
  return (
    <ButtonGroup.Root orientation={orientation} aria-label="Amount">
      <ButtonGroup.Text>NOK</ButtonGroup.Text>
      <Button variant="outline">Less</Button>
      <Button variant="outline">More</Button>
      <Button variant="secondary">Save</Button>
      <ButtonGroup.Separator orientation={orientation === "horizontal" ? "vertical" : "horizontal"} />
      <Button variant="secondary">Share</Button>
    </ButtonGroup.Root>
  );
}

/**
 * Renders React Fuse's ButtonGroup, as `mountButtonGroup` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderButtonGroupOracle = (
  options: ButtonGroupFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<ButtonGroupOracle {...options} />, theme);
