// React Fuse drawing what the Effect UI fixture in `effect/checkbox-card.ts` draws, as the oracle for
// behavior, elements and looks.
import { useState } from "react";
import type { ReactElement } from "react";

import { CheckboxGroup } from "@elmeragroup/fuse/checkbox";
import { CheckboxCard } from "@elmeragroup/fuse/checkbox-card";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { PLANS_VALUE } from "../effect/checkbox-card";
import { renderIn } from "../render-in";

function CheckboxCardOracle(): ReactElement {
  const [value, setValue] = useState<string[]>([...PLANS_VALUE]);
  return (
    <form aria-label="Plans">
      <CheckboxGroup name="plans" value={value} onChange={setValue}>
        <CheckboxCard
          value="insurance"
          title="Insurance"
          tags={["Popular"]}
          description="Covers everything."
          rightContent={<a href="#details">Details</a>}
        />
        <CheckboxCard value="roadside" variant="muted" title="Roadside" description="Towing included." />
        <CheckboxCard value="glass" isDisabled title="Glass" description="Windscreen repairs." />
      </CheckboxGroup>
    </form>
  );
}

/**
 * Renders React Fuse's CheckboxCards in a CheckboxGroup, as `mountCheckboxCards` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCheckboxCardsOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(<CheckboxCardOracle />, theme);
