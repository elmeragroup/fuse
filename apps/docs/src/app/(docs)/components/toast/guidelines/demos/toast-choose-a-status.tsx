"use client";

import type { ReactElement } from "react";
import { useRef } from "react";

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
 * A button that shows one toast, in the viewport of the Toast.Provider around it.
 */
function ToastButton({ label, type, title, description, undo = false }: ToastButtonProps): ReactElement {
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

export function ToastChooseAStatus() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    // `container` and `absolute` keep the stack inside this preview. An app renders one
    // viewport, fixed to the window.
    <div ref={viewportRef} className="relative min-h-[28rem] w-full">
      <Toast.Provider>
        <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton label="Save draft" title="Draft saved" description="You can finish it later." />
            </div>
            <figcaption className="text-sm">Neutral</figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton
                label="Save reading"
                type="success"
                title="Reading saved"
                description="The meter reading is stored."
              />
            </div>
            <figcaption className="text-sm">Success</figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton
                label="Refresh prices"
                type="info"
                title="Prices refreshing"
                description="Spot prices update every 15 minutes."
              />
            </div>
            <figcaption className="text-sm">Info</figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton
                label="Check credit"
                type="warning"
                title="Low credit"
                description="Top up before the next invoice."
              />
            </div>
            <figcaption className="text-sm">Warning</figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton
                label="Send invoice"
                type="error"
                title="Could not send the invoice"
                description="Check the connection and try again."
              />
            </div>
            <figcaption className="text-sm">Error</figcaption>
          </figure>
          <figure className="flex flex-col gap-3">
            <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
              <ToastButton
                label="Sync readings"
                type="loading"
                title="Syncing readings"
                description="Three meters are reporting."
              />
            </div>
            <figcaption className="text-sm">Loading</figcaption>
          </figure>
        </div>
        <Toast.Viewport
          container={viewportRef}
          className="sm:right-0 sm:bottom-0 sm:w-full absolute right-0 bottom-0 w-full"
        />
      </Toast.Provider>
    </div>
  );
}
