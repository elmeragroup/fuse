"use client";

import type { ReactElement } from "react";
import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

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

/** How long the stand-in removal runs before it succeeds. */
const REMOVAL_MS = 2000;

/**
 * An alert dialog whose action runs for two seconds, then succeeds and closes the dialog. Pending
 * ends on success as on failure, which gives Escape and Cancel back.
 */
function AlertDialogWorking(): ReactElement {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const remove = (): void => {
    setPending(true);
    // Stands in for the request that removes the reading.
    setTimeout(() => {
      setPending(false);
      setOpen(false);
    }, REMOVAL_MS);
  };
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete reading</AlertDialog.Trigger>
      <AlertDialog.Content
        title="Delete this reading?"
        actionLabel="Delete"
        isPerformingAction={pending}
        onAction={remove}>
        The reading is removed from the meter&apos;s history.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** An alert dialog whose action is turned off until people do something first. */
function AlertDialogActionUnavailable(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete site</AlertDialog.Trigger>
      <AlertDialog.Content title="Delete this site?" actionLabel="Delete" isActionDisabled>
        Move the site&apos;s three meters to another site before you delete it.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

export function AlertDialogStatesAndBehavior() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogWorking />
        </div>
        <figcaption className="text-sm">Working</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogActionUnavailable />
        </div>
        <figcaption className="text-sm">Action unavailable</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertDialogNeutral />
        </div>
        <figcaption className="text-sm">Must be answered</figcaption>
      </figure>
    </div>
  );
}
