import { Combobox } from "@elmeragroup/fuse/combobox";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { COMBOBOX_FRUITS } from "../effect/combobox";
import { renderIn } from "../render-in";

// React Fuse drawing the combobox of `../effect/combobox.ts`.

/** One option, widened from the fixture's literal tuple so Base UI's item type is one shape. */
type Fruit = { readonly value: string; readonly label: string; readonly disabled?: boolean };

const FRUITS: ReadonlyArray<Fruit> = COMBOBOX_FRUITS;

/**
 * React Fuse's combobox drawing what `mountCombobox` draws: named "Fruit", Banana selected, its
 * clear button shown, four options, one disabled, and the empty row.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderComboboxOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <div style={{ width: 240 }}>
        <Combobox.Root items={FRUITS} defaultValue={FRUITS[1]}>
          <Combobox.Input aria-label="Fruit" showClear />
          <Combobox.Content>
            <Combobox.Empty />
            <Combobox.List>
              {(item: Fruit) => (
                <Combobox.Item key={item.value} value={item} disabled={item.disabled}>
                  {item.label}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Content>
        </Combobox.Root>
      </div>
    </LocaleProvider>,
    theme
  );
