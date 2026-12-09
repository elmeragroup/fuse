"use client";

import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

/** Clear wording: the question, its consequence, and labels that repeat the outcome. */
function AlertDialogWritingDo(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Remove contract</AlertDialog.Trigger>
      <AlertDialog.Content
        title="Remove this contract?"
        actionLabel="Remove"
        cancelLabel="Keep the contract"
        isAutomaticallyCloseOnActionEnabled>
        The customer loses access at the end of the current period.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** Vague wording: a generic question and Yes and No. */
function AlertDialogWritingDont(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Remove contract</AlertDialog.Trigger>
      <AlertDialog.Content
        title="Are you sure?"
        actionLabel="Yes"
        cancelLabel="No"
        isAutomaticallyCloseOnActionEnabled>
        This action cannot be undone.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

export function AlertDialogWriteTheContent() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <AlertDialogWritingDo />
      </DoDontCard>
      <DoDontCard tone="dont">
        <AlertDialogWritingDont />
      </DoDontCard>
    </DoDontGrid>
  );
}
