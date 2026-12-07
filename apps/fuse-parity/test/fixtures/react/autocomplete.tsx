import { Autocomplete } from "@elmeragroup/fuse/autocomplete";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { AUTOCOMPLETE_TAGS } from "../effect/autocomplete";
import { renderIn } from "../render-in";

// React Fuse drawing the autocomplete of `../effect/autocomplete.ts`.

/**
 * React Fuse's autocomplete drawing what `mountAutocomplete` draws: named "Tag", with its caret and
 * clear buttons, three suggestions and the empty row.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderAutocompleteOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <div style={{ width: 240 }}>
        <Autocomplete.Root items={AUTOCOMPLETE_TAGS}>
          <Autocomplete.Input aria-label="Tag" showTrigger showClear />
          <Autocomplete.Content>
            <Autocomplete.Empty />
            <Autocomplete.List>
              {(item: (typeof AUTOCOMPLETE_TAGS)[number]) => (
                <Autocomplete.Item key={item.value} value={item}>
                  {item.label}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Content>
        </Autocomplete.Root>
      </div>
    </LocaleProvider>,
    theme
  );
