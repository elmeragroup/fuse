"use client";

import type { ReactElement } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

/** The default, destructive alert dialog: question, icon, consequence, Cancel and the action. */
export function AlertDialogAnatomy(): ReactElement {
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
export function AlertDialogNeutral(): ReactElement {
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

/** An alert dialog whose action is running. */
export function AlertDialogWorking(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete reading</AlertDialog.Trigger>
      <AlertDialog.Content title="Delete this reading?" actionLabel="Delete" isPerformingAction>
        The reading is removed from the meter&apos;s history.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** An alert dialog whose action is turned off until people do something first. */
export function AlertDialogActionUnavailable(): ReactElement {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="destructive" />}>Delete site</AlertDialog.Trigger>
      <AlertDialog.Content title="Delete this site?" actionLabel="Delete" isActionDisabled>
        Move the site&apos;s three meters to another site before you delete it.
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

/** Clear wording: the question, its consequence, and labels that repeat the outcome. */
export function AlertDialogWritingDo(): ReactElement {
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
export function AlertDialogWritingDont(): ReactElement {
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
