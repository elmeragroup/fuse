"use client";

import { useRef, useState } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Form } from "@elmeragroup/fuse/form";
import type { FormProps } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";
import { Toast } from "@elmeragroup/fuse/toast";

type Address = { address: string };

function AccountSettings() {
  const toastManager = Toast.useToastManager();
  const [address, setAddress] = useState("Storgata 1, Bergen");
  const [errors, setErrors] = useState<FormProps["errors"]>({});
  const [status, setStatus] = useState("");
  const [isRemoveOpen, setIsRemoveOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  // The address the last save replaced, which Undo puts back.
  const savedAddress = useRef(address);

  return (
    <div className="flex flex-col gap-6">
      {/* A state of the page: it stays until the agreement changes. */}
      <Alert.Root
        variant="warning"
        actionLabel="See agreements"
        onAction={() => setStatus("Your app opens the agreements here.")}>
        <Alert.Title>Your fixed price ends on 1 November</Alert.Title>
        <Alert.Description>Choose a new agreement to keep a fixed price.</Alert.Description>
      </Alert.Root>

      <Form<Address>
        errors={errors}
        onFormSubmit={(values) => {
          // One field's value is wrong: the error goes under that field, not in a toast.
          if (values.address.trim() === "") {
            setErrors({ address: "Enter the street address." });
            return;
          }
          setErrors({});
          const previous = savedAddress.current;
          savedAddress.current = values.address;
          // An action finished: confirm it quietly, with Undo because the change can be reversed.
          toastManager.add({
            type: "success",
            title: "Address saved",
            description: values.address,
            actionProps: {
              children: "Undo",
              onClick: () => {
                savedAddress.current = previous;
                setAddress(previous);
                toastManager.add({ title: "Address restored", description: previous });
              },
            },
          });
        }}>
        <div className="flex flex-col items-start gap-4">
          <TextField
            label="Address"
            name="address"
            className="w-full"
            value={address}
            onChange={setAddress}
          />
          <Button type="submit">Save address</Button>
        </div>
      </Form>

      {/* People must decide before something is lost, so the removal asks first. */}
      <AlertDialog.Root open={isRemoveOpen} onOpenChange={setIsRemoveOpen}>
        <AlertDialog.Trigger render={<Button variant="destructive" className="self-start" />}>
          Remove saved card
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Remove the saved card?"
          actionLabel="Remove card"
          isPerformingAction={isRemoving}
          onAction={() => {
            setIsRemoving(true);
            // Stands in for the request: close the dialog once the removal succeeds.
            window.setTimeout(() => {
              setIsRemoving(false);
              setIsRemoveOpen(false);
              toastManager.add({ type: "success", title: "Card removed" });
            }, 600);
          }}>
          You need to add a card again before your next payment.
        </AlertDialog.Content>
      </AlertDialog.Root>

      <p role="status" className="text-sm text-muted-foreground">
        {status}
      </p>
    </div>
  );
}

export function FeedbackExample() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    // `container` and `absolute` keep the stack inside this preview. An app renders one
    // viewport, fixed to the window.
    <div ref={viewportRef} className="max-w-md relative min-h-[36rem] w-full">
      <Toast.Provider>
        <AccountSettings />
        <Toast.Viewport
          container={viewportRef}
          className="sm:right-0 sm:bottom-0 sm:w-full absolute right-0 bottom-0 w-full"
        />
      </Toast.Provider>
    </div>
  );
}
