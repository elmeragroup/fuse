import type { ReactElement } from "react";

import { Sheet } from "@elmeragroup/fuse/sheet";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { SheetFixtureOptions } from "../effect/sheet";
import { renderIn } from "../render-in";

// React Fuse drawing the sheet of `../effect/sheet.ts`.

function SheetOracle(options: SheetFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <Sheet.Root side={options.side}>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <Sheet.Trigger>Open details</Sheet.Trigger>
        </div>
        <Sheet.Content>
          <Sheet.Header>
            <Sheet.Title>Meter details</Sheet.Title>
            <Sheet.Description>Readings for this address.</Sheet.Description>
          </Sheet.Header>
          <Sheet.Body>Usage history.</Sheet.Body>
          <Sheet.Footer>
            <Sheet.Close>Done</Sheet.Close>
          </Sheet.Footer>
        </Sheet.Content>
      </Sheet.Root>
    </>
  );
}

/**
 * Renders React Fuse's Sheet after a "Behind" button, as `mountSheet` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount, for a test that renders the adapter after it.
 */
export const renderSheetOracle = (options: SheetFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SheetOracle {...options} />, theme);
