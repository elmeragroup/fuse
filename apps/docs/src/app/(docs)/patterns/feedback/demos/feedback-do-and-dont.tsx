"use client";

import { useRef } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

function Pairs() {
  const toastManager = Toast.useToastManager();
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <Button
          variant="outline"
          onClick={() =>
            toastManager.add({ type: "success", title: "Address saved", actionProps: { children: "Undo" } })
          }>
          Save address
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont">
        <AlertDialog.Root>
          <AlertDialog.Trigger render={<Button variant="outline" />}>Save address</AlertDialog.Trigger>
          <AlertDialog.Content title="Success!" actionLabel="OK">
            Your address was saved.
          </AlertDialog.Content>
        </AlertDialog.Root>
      </DoDontCard>
      <DoDontCard tone="do">
        <Alert.Root
          variant="destructive"
          role="status"
          className="w-full"
          actionLabel="Pay invoice 1042"
          onAction={() => undefined}>
          <Alert.Title level={4}>Invoice 1042 is overdue</Alert.Title>
        </Alert.Root>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Button
          variant="outline"
          onClick={() =>
            toastManager.add({ title: "Invoice 1042 is overdue", actionProps: { children: "Click here" } })
          }>
          Check invoices
        </Button>
      </DoDontCard>
    </DoDontGrid>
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
