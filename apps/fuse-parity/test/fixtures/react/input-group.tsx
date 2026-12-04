import { X } from "@elmeragroup/fuse/icons";
import { InputGroup } from "@elmeragroup/fuse/input-group";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { InputGroupFixtureOptions } from "../effect/input-group";
import { renderIn } from "../render-in";

// React Fuse drawing the InputGroup of `../effect/input-group.ts`.

/**
 * Renders React Fuse's InputGroup, as `mountInputGroup` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderInputGroupOracle = (options: InputGroupFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    options.textarea ? (
      <InputGroup.Root size={options.size}>
        <InputGroup.Textarea aria-label="Message" defaultValue="Ring first." disabled={options.disabled} />
        <InputGroup.Addon align="block-end">
          <InputGroup.Text>0/200</InputGroup.Text>
        </InputGroup.Addon>
      </InputGroup.Root>
    ) : (
      <InputGroup.Root size={options.size}>
        <InputGroup.Addon>
          <InputGroup.Text>NO</InputGroup.Text>
        </InputGroup.Addon>
        <InputGroup.Input aria-label="Account" defaultValue="1234" disabled={options.disabled} />
        <InputGroup.Addon align="inline-end">
          <InputGroup.Button size="icon-sm" aria-label="Clear" disabled={options.disabled}>
            <X aria-hidden />
          </InputGroup.Button>
        </InputGroup.Addon>
      </InputGroup.Root>
    ),
    theme
  );
