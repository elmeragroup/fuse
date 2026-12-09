"use client";

import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

type DialogTitleExampleProps = {
  /** The dialog's title. */
  title: string;
};

/** A dialog opened from "Move the meter reading", titled as given. */
function DialogTitleExample({ title }: DialogTitleExampleProps): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Move the meter reading</Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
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

export function DialogWriteTheTitle() {
  return (
    <DoDontGrid caseWidth="wide">
      <DoDontCard tone="do">
        <DialogTitleExample title="Move the meter reading" />
      </DoDontCard>
      <DoDontCard tone="dont">
        <DialogTitleExample title="Please note" />
      </DoDontCard>
    </DoDontGrid>
  );
}
