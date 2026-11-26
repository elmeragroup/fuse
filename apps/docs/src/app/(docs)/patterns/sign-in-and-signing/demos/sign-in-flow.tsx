"use client";

import { useRef, useState } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { Button } from "@elmeragroup/fuse/button";
import { DescriptionList } from "@elmeragroup/fuse/description-list";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Heading } from "@elmeragroup/fuse/heading";
import { BankIdDna, Vipps } from "@elmeragroup/fuse/icons";
import { Loader } from "@elmeragroup/fuse/loader";

type Method = "BankID" | "Vipps";
type Step = "log-in" | "review" | "signed";
// What the other app is doing: logging in with a method, or signing with BankID.
type Handoff = { action: "log-in"; method: Method } | { action: "sign"; method: "BankID" };

const HEADINGS = {
  "log-in": "Log in to My page",
  review: "Review and sign",
  signed: "Agreement signed",
} satisfies Record<Step, string>;

export function SignInFlow() {
  const [step, setStep] = useState<Step>("log-in");
  const [handoff, setHandoff] = useState<Handoff>({ action: "log-in", method: "BankID" });
  const [waiting, setWaiting] = useState(false);
  const [cancelled, setCancelled] = useState<Handoff | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // An approval moves to a new step, so the dialog returns focus to its heading. A cancel keeps
  // the step, and focus returns to the button that started the hand-off. A retry keeps the Alert
  // mounted until approval, so its Try again button is still there to take focus back.
  const approved = useRef(false);

  function start(next: Handoff) {
    approved.current = false;
    setHandoff(next);
    setWaiting(true);
  }

  function cancel() {
    setCancelled(handoff);
    setWaiting(false);
  }

  // Stands in for the other app: the real flow learns the result from the provider.
  function approve() {
    approved.current = true;
    setCancelled(null);
    setStep(handoff.action === "sign" ? "signed" : "review");
    setWaiting(false);
  }

  return (
    <div className="max-w-sm flex flex-col items-start gap-4">
      <Heading level={3} ref={heading} tabIndex={-1}>
        {HEADINGS[step]}
      </Heading>

      {cancelled === null ? null : (
        <Alert.Root
          variant="warning"
          className="w-full"
          actionLabel="Try again"
          onAction={() => start(cancelled)}>
          <Alert.Title>{cancelled.action === "sign" ? "Signing cancelled" : "Login cancelled"}</Alert.Title>
          <Alert.Description>
            {cancelled.action === "sign"
              ? "The agreement is not signed."
              : "You are not logged in. Try again, or choose another method."}
          </Alert.Description>
        </Alert.Root>
      )}

      {step === "log-in" ? (
        <div className="flex w-full flex-col gap-2">
          <Button onClick={() => start({ action: "log-in", method: "BankID" })}>
            <BankIdDna data-icon="inline-start" />
            Log in with BankID
          </Button>
          <Button onClick={() => start({ action: "log-in", method: "Vipps" })}>
            <Vipps data-icon="inline-start" className="size-auto" />
            Log in with Vipps
          </Button>
        </div>
      ) : null}

      {step === "review" ? (
        <>
          <DescriptionList.Root className="w-full">
            {/* oxlint-disable-next-line jsx-a11y/heading-has-content -- useRender renders the Heading's children into this h4, the outline level under the demo's h3, as the part's JSDoc shows */}
            <DescriptionList.Heading render={<h4 />}>You are signing</DescriptionList.Heading>
            <DescriptionList.Content>
              <DescriptionList.Item>
                <DescriptionList.Term>Agreement</DescriptionList.Term>
                <DescriptionList.Details>Fixed price, 12 months</DescriptionList.Details>
              </DescriptionList.Item>
              <DescriptionList.Item>
                <DescriptionList.Term>Address</DescriptionList.Term>
                <DescriptionList.Details>Storgata 1, Bergen</DescriptionList.Details>
              </DescriptionList.Item>
              <DescriptionList.Item>
                <DescriptionList.Term>Starts</DescriptionList.Term>
                <DescriptionList.Details>1 Nov 2026</DescriptionList.Details>
              </DescriptionList.Item>
            </DescriptionList.Content>
          </DescriptionList.Root>
          <Button onClick={() => start({ action: "sign", method: "BankID" })}>
            <BankIdDna data-icon="inline-start" />
            Sign with BankID
          </Button>
        </>
      ) : null}

      {step === "signed" ? (
        <>
          <p className="text-sm text-muted-foreground">Your fixed price starts on 1 Nov 2026.</p>
          <Button
            variant="outline"
            onClick={() => {
              setStep("log-in");
              // The heading stays mounted across steps, so it can take focus from the removed button.
              heading.current?.focus();
            }}>
            Start over
          </Button>
        </>
      ) : null}

      <Dialog.Root
        open={waiting}
        onOpenChange={(open) => {
          if (!open) cancel();
        }}>
        <Dialog.Content
          size="sm"
          showCloseButton={false}
          finalFocus={() => (approved.current ? heading.current : true)}>
          <Dialog.Header>
            <Dialog.Title>Open {handoff.method} on your phone</Dialog.Title>
            <Dialog.Description>
              {handoff.action === "sign"
                ? "Confirm the signature in the BankID app."
                : `We're waiting for you to confirm in the ${handoff.method} app.`}
            </Dialog.Description>
          </Dialog.Header>
          <Loader size="medium" label={`Waiting for ${handoff.method}`} />
          <Dialog.Footer>
            <Dialog.Close render={<Button variant="outline" />}>Cancel</Dialog.Close>
            <Button variant="ghost" onClick={approve}>
              Simulate approval
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}
