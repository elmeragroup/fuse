"use client";

import { useRef } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

function Pairs() {
  const toastManager = Toast.useToastManager();
  return (
    <div className="sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">
          <Button
            variant="outline"
            onClick={() =>
              toastManager.add({ type: "success", title: "Address saved", actionProps: { children: "Undo" } })
            }>
            Save address
          </Button>
        </div>
        <figcaption className="text-sm">Do: confirm good news quietly, with Undo.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">
          <AlertDialog.Root>
            <AlertDialog.Trigger render={<Button variant="outline" />}>Save address</AlertDialog.Trigger>
            <AlertDialog.Content title="Success!" actionLabel="OK">
              Your address was saved.
            </AlertDialog.Content>
          </AlertDialog.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t: interrupt with a dialog to say it went well.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center rounded-lg border p-3">
          <Alert.Root
            variant="destructive"
            role="status"
            className="w-full"
            actionLabel="Pay invoice 1042"
            onAction={() => undefined}>
            <Alert.Title level={4}>Invoice 1042 is overdue</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">
          Do: keep a problem in an Alert, with an action that says what it does.
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">
          <Button
            variant="outline"
            onClick={() =>
              toastManager.add({ title: "Invoice 1042 is overdue", actionProps: { children: "Click here" } })
            }>
            Check invoices
          </Button>
        </div>
        <figcaption className="text-sm">Don&apos;t: put a problem in a toast that disappears.</figcaption>
      </figure>
    </div>
  );
}

export function FeedbackDoAndDont() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    // `container` and `absolute` keep the toast stack inside this preview.
    <div ref={viewportRef} className="max-w-xl relative w-full pb-24">
      <Toast.Provider>
        <Pairs />
        <Toast.Viewport
          container={viewportRef}
          className="sm:right-0 sm:bottom-0 sm:w-full absolute right-0 bottom-0 w-full"
        />
      </Toast.Provider>
    </div>
  );
}
