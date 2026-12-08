"use client";

import { useRef } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

function Pairs() {
  const toastManager = Toast.useToastManager();
  return (
    <DoDontGrid>
      <DoDontCard tone="do" caption="Label the action with its verb and object.">
        <Button size="sm" variant="outline">
          Cancel
        </Button>
        <Button size="sm" variant="destructive">
          End agreement
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Write Yes and No.">
        <Button size="sm" variant="outline">
          No
        </Button>
        <Button size="sm">Yes</Button>
      </DoDontCard>
      <DoDontCard tone="do" caption="Remove at once and offer Undo.">
        <Button
          variant="outline"
          onClick={() => toastManager.add({ title: "Reading removed", actionProps: { children: "Undo" } })}>
          Remove reading
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Ask “Are you sure?” for every removal.">
        <AlertDialog.Root>
          <AlertDialog.Trigger render={<Button variant="outline" />}>Remove reading</AlertDialog.Trigger>
          <AlertDialog.Content title="Are you sure?" actionLabel="OK">
            This cannot be undone.
          </AlertDialog.Content>
        </AlertDialog.Root>
      </DoDontCard>
    </DoDontGrid>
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
