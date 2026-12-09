"use client";

import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

/** The default, destructive alert dialog: question, icon, consequence, Cancel and the action. */
function AlertDialogAnatomyExample(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete order</AlertDialog.Trigger>
      <AlertDialog.Content title="Delete order?" actionLabel="Delete" isAutomaticallyCloseOnActionEnabled>
        This permanently removes the order and cannot be undone.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

export function AlertDialogAnatomy() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogAnatomyExample />
        </div>
        <figcaption className="text-sm">Open the alert dialog to see its parts.</figcaption>
      </figure>
    </div>
  );
}
