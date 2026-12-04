import { Field } from "@elmeragroup/fuse/field";
import { Textarea } from "@elmeragroup/fuse/textarea";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { TextareaFixtureOptions } from "../effect/textarea";
import { renderIn } from "../render-in";

// React Fuse drawing the Textarea of `../effect/textarea.ts`.

/**
 * Renders React Fuse's Textarea in a Field, as `mountTextarea` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextareaOracle = (options: TextareaFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <Field.Root disabled={options.disabled ? true : undefined}>
      <Field.Label>Notes</Field.Label>
      <Field.Control
        render={
          <Textarea
            name="notes"
            size={options.size}
            disabled={options.disabled}
            defaultValue={"Ring first.\nLeave it by the door."}
          />
        }
      />
      <Field.Description>For the driver.</Field.Description>
    </Field.Root>,
    theme
  );
