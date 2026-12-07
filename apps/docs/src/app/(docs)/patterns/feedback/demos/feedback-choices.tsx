"use client";

import { useRef } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";
import { Toast } from "@elmeragroup/fuse/toast";

function Choices() {
  const toastManager = Toast.useToastManager();
  return (
    <div className="sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">
          <Button
            variant="outline"
            onClick={() =>
              toastManager.add({
                type: "success",
                title: "Address saved",
                description: "Storgata 1, Bergen",
                actionProps: { children: "Undo" },
              })
            }>
            Save address
          </Button>
        </div>
        <figcaption className="text-sm">Toast: an action finished and people can carry on.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center rounded-lg border p-3">
          <Alert.Root variant="warning" role="status" className="w-full">
            <Alert.Title level={4}>Your fixed price ends on 1 November</Alert.Title>
            <Alert.Description>Choose a new agreement to keep a fixed price.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Alert: a state that stays true until something changes.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center rounded-lg border p-3">
          <TextField label="Address" isInvalid errorMessage="Enter the street address." className="w-full" />
        </div>
        <figcaption className="text-sm">Field error: one field&apos;s value is wrong.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">
          <AlertDialog.Root>
            <AlertDialog.Trigger render={<Button variant="destructive" />}>
              Remove saved card
            </AlertDialog.Trigger>
            <AlertDialog.Content title="Remove the saved card?" actionLabel="Remove card">
              You need to add a card again before your next payment.
            </AlertDialog.Content>
          </AlertDialog.Root>
        </div>
        <figcaption className="text-sm">AlertDialog: people must decide before they continue.</figcaption>
      </figure>
    </div>
  );
}

export function FeedbackChoices() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    // `container` and `absolute` keep the toast stack inside this preview.
    <div ref={viewportRef} className="max-w-xl relative w-full pb-24">
      <Toast.Provider>
        <Choices />
        <Toast.Viewport
          container={viewportRef}
          className="sm:right-0 sm:bottom-0 sm:w-full absolute right-0 bottom-0 w-full"
        />
      </Toast.Provider>
    </div>
  );
}
