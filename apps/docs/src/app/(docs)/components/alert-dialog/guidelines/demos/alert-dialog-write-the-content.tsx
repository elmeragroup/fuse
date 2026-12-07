"use client";

import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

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
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogWritingDo />
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogWritingDont />
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
