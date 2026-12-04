// React Fuse drawing what the Effect UI fixture in `effect/radio-item.ts` draws, as the oracle for
// elements and looks.
import { useState } from "react";
import type { ReactElement } from "react";

import { RadioItem, RadioItemGroup } from "@elmeragroup/fuse/radio-group";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { RADIO_ITEM_VALUE } from "../effect/radio-item";
import type { RadioItemFixtureOptions } from "../effect/radio-item";
import { renderIn } from "../render-in";

function RadioItemOracle({ orientation }: RadioItemFixtureOptions): ReactElement {
  const [value, setValue] = useState(RADIO_ITEM_VALUE);
  return (
    <form aria-label="Order">
      <RadioItemGroup name="plan" orientation={orientation} value={value} onChange={setValue}>
        <RadioItem value="fixed">
          <RadioItem.Content>
            <RadioItem.Title>Fixed price</RadioItem.Title>
            <RadioItem.Description>Locked for twelve months.</RadioItem.Description>
          </RadioItem.Content>
          <RadioItem.Actions>€10</RadioItem.Actions>
          <RadioItem.SubSection>Billed monthly.</RadioItem.SubSection>
        </RadioItem>
        <RadioItem value="variable" isDisabled>
          <RadioItem.Content>
            <RadioItem.Title>Variable price</RadioItem.Title>
          </RadioItem.Content>
        </RadioItem>
        <RadioItem value="spot" controlPosition="end">
          <RadioItem.Content>
            <RadioItem.Title>Spot price</RadioItem.Title>
          </RadioItem.Content>
        </RadioItem>
      </RadioItemGroup>
    </form>
  );
}

/**
 * Renders React Fuse's RadioItem rows, as `mountRadioItems` draws the adapter's.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderRadioItemsOracle = (options: RadioItemFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<RadioItemOracle {...options} />, theme);
