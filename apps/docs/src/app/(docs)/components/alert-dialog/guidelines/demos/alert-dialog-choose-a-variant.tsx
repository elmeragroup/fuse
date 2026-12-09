"use client";

import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

/** The default, destructive alert dialog: question, icon, consequence, Cancel and the action. */
function AlertDialogAnatomy(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete order</AlertDialog.Trigger>
      <AlertDialog.Content title="Delete order?" actionLabel="Delete" isAutomaticallyCloseOnActionEnabled>
        This permanently removes the order and cannot be undone.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** The neutral variant, for a decision that is safe to take. */
function AlertDialogNeutral(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="outline" />}>Archive meter</AlertDialog.Trigger>
      <AlertDialog.Content
        variant="neutral"
        title="Archive this meter?"
        actionLabel="Archive"
        isAutomaticallyCloseOnActionEnabled>
        Readings stay in history. The meter leaves the active list.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

export function AlertDialogChooseAVariant() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogAnatomy />
        </div>
        <figcaption className="text-sm">Destructive</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogNeutral />
        </div>
        <figcaption className="text-sm">Neutral</figcaption>
      </figure>
    </div>
  );
}
