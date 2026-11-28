"use client";

import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Form } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";

type Transfer = { account: string; amount: string };

// Stands in for the request that sends the transfer.
function sendTransfer(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 2000);
  });
}

export function FormConfirmBeforeSubmit() {
  const [transfer, setTransfer] = useState<Transfer>({ account: "", amount: "" });
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [status, setStatus] = useState("");

  async function send() {
    setFailure("");
    setIsSending(true);
    try {
      await sendTransfer();
      setStatus(`Sent ${transfer.amount} NOK to ${transfer.account}.`);
      setIsConfirming(false);
    } catch {
      // The dialog stays open, so the user can send again or cancel.
      setFailure("The transfer failed. Nothing was sent.");
    } finally {
      // Clear it on a failure too, or the dialog cannot close.
      setIsSending(false);
    }
  }

  return (
    <>
      <Form
        onFormSubmit={(values) => {
          // Runs only once every field is valid. A submit while the dialog is open would change
          // the values under the question the user is answering, so it does nothing.
          if (isConfirming) {
            return;
          }
          setTransfer({ account: String(values.account), amount: String(values.amount) });
          setFailure("");
          setStatus("");
          setIsConfirming(true);
        }}>
        <div className="flex flex-col gap-4">
          <TextField label="Account number" name="account" filter="numeric" isRequired />
          <TextField label="Amount in NOK" name="amount" filter="numeric" isRequired />
          <Button type="submit" className="self-start">
            Send
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {status}
          </p>
        </div>
      </Form>
      <AlertDialog.Root open={isConfirming} onOpenChange={setIsConfirming}>
        {/* `destructive` opens with focus on Cancel, because the transfer cannot be undone. */}
        <AlertDialog.Content
          variant="destructive"
          title={`Send ${transfer.amount} NOK?`}
          actionLabel="Send"
          isPerformingAction={isSending}
          onAction={() => {
            void send();
          }}>
          The money goes to account {transfer.account} and cannot be recalled.
          {/* The open dialog hides the form's status from assistive technology, so a failure is
              announced from inside the dialog. */}
          <span role="alert" className="block text-error">
            {failure}
          </span>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}
