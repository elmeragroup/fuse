"use client";

import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

/** A dialog with every part: title, description, footer actions and the corner close button. */
function DialogAnatomy(): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Move the meter reading</Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Move the meter reading</Dialog.Title>
          <Dialog.Description>
            The reading is copied to the new address and the old contract is closed.
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="outline" />}>Cancel</Dialog.Close>
          <Button>Move reading</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

/** A dialog that closes from a footer button instead of the corner. */
function DialogFooterClose(): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Cancel the contract</Dialog.Trigger>
      <Dialog.Content showCloseButton={false}>
        <Dialog.Header>
          <Dialog.Title>Cancel the contract</Dialog.Title>
          <Dialog.Description>
            The contract ends on the last day of the current notice period.
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer showCloseButton>
          <Button>Cancel contract</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export function DialogWaysToClose() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogAnatomy />
        </div>
        <figcaption className="text-sm">Corner button</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogFooterClose />
        </div>
        <figcaption className="text-sm">Footer button</figcaption>
      </figure>
    </div>
  );
}
