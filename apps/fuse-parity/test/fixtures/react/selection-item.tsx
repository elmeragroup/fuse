// React Fuse drawing what the Effect UI fixture in `effect/selection-item.ts` draws, as the oracle
// for behavior, elements and looks.
import { useState } from "react";
import type { ReactElement } from "react";

import { CheckboxItem, CheckboxItemGroup } from "@elmeragroup/fuse/checkbox";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SELECTION_VALUE } from "../effect/selection-item";
import type { SelectionItemFixtureOptions } from "../effect/selection-item";
import { renderIn } from "../render-in";

function SelectionItemOracle({ orientation }: SelectionItemFixtureOptions): ReactElement {
  const [value, setValue] = useState<string[]>([...SELECTION_VALUE]);
  return (
    <form aria-label="Order">
      <CheckboxItemGroup name="plans" orientation={orientation} value={value} onChange={setValue}>
        <CheckboxItem value="fixed">
          <CheckboxItem.Content>
            <CheckboxItem.Title>Fixed price</CheckboxItem.Title>
            <CheckboxItem.Description>Locked for twelve months.</CheckboxItem.Description>
          </CheckboxItem.Content>
          <CheckboxItem.Actions>€10</CheckboxItem.Actions>
          <CheckboxItem.SubSection>Billed monthly.</CheckboxItem.SubSection>
        </CheckboxItem>
        <CheckboxItem value="variable" isDisabled>
          <CheckboxItem.Content>
            <CheckboxItem.Title>Variable price</CheckboxItem.Title>
          </CheckboxItem.Content>
        </CheckboxItem>
        <CheckboxItem value="spot" controlPosition="end">
          <CheckboxItem.Content>
            <CheckboxItem.Title>Spot price</CheckboxItem.Title>
          </CheckboxItem.Content>
        </CheckboxItem>
      </CheckboxItemGroup>
    </form>
  );
}

/**
 * Renders React Fuse's CheckboxItem rows, as `mountSelectionItems` draws the adapter's.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSelectionItemsOracle = (
  options: SelectionItemFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<SelectionItemOracle {...options} />, theme);
