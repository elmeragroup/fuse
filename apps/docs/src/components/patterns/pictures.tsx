"use client";

import type { ReactElement, ReactNode } from "react";

import { tv } from "tailwind-variants";

import { Alert } from "@elmeragroup/fuse/alert";
import { Button } from "@elmeragroup/fuse/button";
import { CheckCircle } from "@elmeragroup/fuse/icons";
import { Loader } from "@elmeragroup/fuse/loader";

/**
 * Stills of overlays for the pattern pages' cards. A toast or a dialog cannot render in place
 * outside its provider and portal, so these pose its surface from the same role tokens, around
 * real Fuse Buttons. The cards hide them from assistive technology.
 */
const pictures = tv({
  slots: {
    toast:
      "shadow-lg flex w-full max-w-70 items-start gap-2.5 rounded-md border border-border bg-popover px-3.5 py-3 text-popover-foreground",
    toastIcon: "mt-px size-4.5 shrink-0 text-success",
    toastText: "flex min-w-0 flex-1 flex-col gap-0.5",
    toastTitle: "text-sm font-medium",
    toastDescription: "text-xs text-muted-foreground",
    dialog:
      "shadow-lg flex w-full max-w-75 flex-col gap-2 rounded-md bg-popover p-4.5 text-popover-foreground",
    dialogTitle: "text-base font-medium",
    dialogDescription: "text-xs/5 text-muted-foreground",
    dialogActions: "flex justify-end gap-2 pt-1.5",
  },
});

const p = pictures();

type ToastPictureProps = {
  title: string;
  description?: string;
  /** The toast's action, such as Undo. */
  action?: string;
  /** The leading mark: a success check, a spinner while a promise runs, or none. */
  mark?: "success" | "loading" | "none";
};

/** A toast as it sits in its stack. */
export function ToastPicture({
  title,
  description,
  action,
  mark = "success",
}: ToastPictureProps): ReactElement {
  return (
    <div className={p.toast()}>
      {mark === "success" ? <CheckCircle aria-hidden="true" weight="bold" className={p.toastIcon()} /> : null}
      {mark === "loading" ? <Loader size="small" /> : null}
      <div className={p.toastText()}>
        <span className={p.toastTitle()}>{title}</span>
        {description === undefined ? null : <span className={p.toastDescription()}>{description}</span>}
      </div>
      {action === undefined ? null : (
        <Button size="xs" variant="outline">
          {action}
        </Button>
      )}
    </div>
  );
}

type DialogPictureProps = {
  title: string;
  description?: string;
  /** The buttons at its end, last one the action. */
  actions: ReactNode;
};

/** A dialog's popup, as it sits on its scrim. */
export function DialogPicture({ title, description, actions }: DialogPictureProps): ReactElement {
  return (
    <div className={p.dialog()}>
      <span className={p.dialogTitle()}>{title}</span>
      {description === undefined ? null : <span className={p.dialogDescription()}>{description}</span>}
      <div className={p.dialogActions()}>{actions}</div>
    </div>
  );
}

type AlertPictureProps = {
  variant: "default" | "warning" | "destructive" | "info" | "success";
  title: string;
  description?: string;
  /** The action's label. Its press does nothing: the picture is a still. */
  action?: string;
};

/** A Fuse Alert posed in a card. It is not announced, since the card hides it. */
export function AlertPicture({ variant, title, description, action }: AlertPictureProps): ReactElement {
  const content = (
    <>
      <Alert.Title level={4}>{title}</Alert.Title>
      {description === undefined ? null : <Alert.Description>{description}</Alert.Description>}
    </>
  );
  return action === undefined ? (
    <Alert.Root variant={variant} role="none" className="w-full">
      {content}
    </Alert.Root>
  ) : (
    <Alert.Root
      variant={variant}
      role="none"
      className="w-full"
      actionLabel={action}
      onAction={() => undefined}>
      {content}
    </Alert.Root>
  );
}
