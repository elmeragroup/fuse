"use client";

import { useId, useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Form } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";

type Transfer = { account: string; amount: string };

type SendResult = "sent" | "refused" | "unknown";

// Stands in for the request that sends the transfer. The server answers "refused" when it did not
// record the transfer, here for an amount over 10,000 NOK. A request that gets no answer, such as on
// a lost connection, rejects. The transfer may or may not be recorded then, so it is "unknown".
async function sendTransfer(transfer: Transfer): Promise<SendResult> {
  try {
    return await new Promise<"sent" | "refused">((resolve) => {
      window.setTimeout(() => {
        resolve(Number(transfer.amount) > 10_000 ? "refused" : "sent");
      }, 2000);
    });
  } catch {
    return "unknown";
  }
}

// What the dialog says after a request that did not send the transfer.
const FAILURE = {
  refused: "The bank refused the transfer. Nothing was sent.",
  unknown: "We could not confirm the transfer. Check your transfers before you send it again.",
} as const;

export function FormConfirmBeforeSubmit() {
  const [transfer, setTransfer] = useState<Transfer>({ account: "", amount: "" });
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // What the last request answered, until the form is submitted again.
  const [result, setResult] = useState<SendResult | null>(null);
  const [status, setStatus] = useState("");
  const descriptionId = useId();
  const failure = result === null || result === "sent" ? "" : FAILURE[result];

  async function send() {
    setResult(null);
    setIsSending(true);
    const answer = await sendTransfer(transfer);
    // Cleared when the request settles, so a refusal can be sent again or cancelled.
    setIsSending(false);
    setResult(answer);
    // Only a sent transfer closes the dialog. A refusal and an unknown outcome stay in it, where
    // the alert announces them.
    if (answer === "sent") {
      setIsConfirming(false);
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
          setResult(null);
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
      <AlertDialog.Root
        open={isConfirming}
        onOpenChange={setIsConfirming}
        onOpenChangeComplete={(open) => {
          // The open dialog hides the form's status from assistive technology, so a status set
          // then is not announced. It is set once the dialog has closed.
          if (open) {
            return;
          }
          if (result === "sent") {
            setStatus(`Sent ${transfer.amount} NOK to ${transfer.account}.`);
          }
          if (result === "unknown") {
            setStatus(FAILURE.unknown);
          }
        }}>
        {/* `destructive` opens with focus on Cancel, because the transfer cannot be undone. The
            description names only the transfer text, so the alert is not read again with it.
            After an unknown outcome the transfer may have gone through, so Send is disabled and
            the one button left closes the dialog. */}
        <AlertDialog.Content
          variant="destructive"
          title={`Send ${transfer.amount} NOK?`}
          actionLabel="Send"
          cancelLabel={result === "unknown" ? "Close" : "Cancel"}
          isActionDisabled={result === "unknown"}
          isPerformingAction={isSending}
          aria-describedby={descriptionId}
          onAction={() => {
            void send();
          }}>
          <span id={descriptionId}>The money goes to account {transfer.account} and cannot be recalled.</span>
          {/* A refusal and an unknown outcome are announced from inside the dialog. */}
          <span role="alert" className="block text-error">
            {failure}
          </span>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}
