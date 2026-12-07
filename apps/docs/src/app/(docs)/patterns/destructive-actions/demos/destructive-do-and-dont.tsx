"use client";

import { useRef } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

function Pairs() {
  const toastManager = Toast.useToastManager();
  return (
    <div className="sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-lg border p-3">
          <Button size="sm" variant="outline">
            Cancel
          </Button>
          <Button size="sm" variant="destructive">
            End agreement
          </Button>
        </div>
        <figcaption className="text-sm">Do: label the action with its verb and object.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-lg border p-3">
          <Button size="sm" variant="outline">
            No
          </Button>
          <Button size="sm">Yes</Button>
        </div>
        <figcaption className="text-sm">Don&apos;t: write Yes and No.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">
          <Button
            variant="outline"
            onClick={() => toastManager.add({ title: "Reading removed", actionProps: { children: "Undo" } })}>
            Remove reading
          </Button>
        </div>
        <figcaption className="text-sm">Do: remove at once and offer Undo.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">
          <AlertDialog.Root>
            <AlertDialog.Trigger render={<Button variant="outline" />}>Remove reading</AlertDialog.Trigger>
            <AlertDialog.Content title="Are you sure?" actionLabel="OK">
              This cannot be undone.
            </AlertDialog.Content>
          </AlertDialog.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t: ask “Are you sure?” for every removal.</figcaption>
      </figure>
    </div>
  );
}

export function DestructiveDoAndDont() {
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
