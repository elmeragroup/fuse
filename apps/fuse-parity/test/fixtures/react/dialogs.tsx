import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { AlertDialogFixtureOptions, DialogFixtureOptions } from "../effect/dialogs";
import { renderIn } from "../render-in";

// React Fuse drawing the dialogs of `../effect/dialogs.ts`.

function DialogOracle(options: DialogFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <Dialog.Root defaultOpen={options.open}>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <Dialog.Trigger>Open terms</Dialog.Trigger>
        </div>
        <Dialog.Content
          closeLabel={options.closeLabel ?? undefined}
          className={options.popupClass ?? undefined}>
          <Dialog.Header>
            <Dialog.Title>Contract terms</Dialog.Title>
            <Dialog.Description>Read before you sign.</Dialog.Description>
          </Dialog.Header>
          {options.footer === true ? (
            <Dialog.Footer showCloseButton>
              <Dialog.Close>Decline</Dialog.Close>
            </Dialog.Footer>
          ) : (
            <Dialog.Close>Decline</Dialog.Close>
          )}
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

/**
 * Renders React Fuse's Dialog after a "Behind" button, as `mountDialog` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount, for a test that renders the adapter after it.
 */
export const renderDialogOracle = (options: DialogFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<DialogOracle {...options} />, theme);

function AlertDialogOracle(options: AlertDialogFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <AlertDialog.Root>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
        </div>
        <AlertDialog.Content
          title="Delete this order?"
          actionLabel="Delete"
          variant={options.variant}
          isPerformingAction={options.performing}>
          This permanently removes the order.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}

/**
 * Renders React Fuse's AlertDialog after a "Behind" button, as `mountAlertDialog` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderAlertDialogOracle = (
  options: AlertDialogFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<AlertDialogOracle {...options} />, theme);

/**
 * Renders React Fuse's Dialog with its trigger rendered as an outline Button, as `mountTriggerButton`
 * draws Fuse's for Effect UI.
 *
 * @returns The container and `unmount`.
 */
export const renderTriggerButtonOracle = () =>
  renderIn(
    <Dialog.Root>
      <div>
        <Dialog.Trigger render={<Button variant="outline" />}>Edit profile</Dialog.Trigger>
      </div>
      <Dialog.Content>
        <Dialog.Title>Edit profile</Dialog.Title>
      </Dialog.Content>
    </Dialog.Root>,
    fkasPrivate
  );
