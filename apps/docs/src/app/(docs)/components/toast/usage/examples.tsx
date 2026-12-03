"use client";

import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

type ToastButtonProps = {
  /** The button's label. */
  label: string;
  /** The toast's status; leave it out for a neutral toast. */
  type?: "success" | "info" | "warning" | "error" | "loading";
  title: string;
  description: string;
  /** Adds an Undo action that reports the restore in a toast of its own. */
  undo?: boolean;
};

/**
 * A button that shows one toast. The toast lands in the docs site's own viewport, which the shell
 * mounts once for the whole site, as an app does.
 */
export function ToastButton({
  label,
  type,
  title,
  description,
  undo = false,
}: ToastButtonProps): ReactElement {
  const toastManager = Toast.useToastManager();
  const show = (): void => {
    const options: Parameters<typeof toastManager.add>[0] = { title, description };
    if (type !== undefined) options.type = type;
    if (undo) {
      options.actionProps = {
        children: "Undo",
        onClick: () => {
          toastManager.add({ type: "success", title: "Invoice restored" });
        },
      };
    }
    toastManager.add(options);
  };
  return (
    <Button variant="outline" onClick={show}>
      {label}
    </Button>
  );
}
