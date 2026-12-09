"use client";

import type { ReactElement } from "react";
import { useRef } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

const CLAUSES = Array.from({ length: 24 }, (_, index) => index + 1);

/** Long content that opens at its title and scrolls. */
function DialogLongContentExample(): ReactElement {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Open the full terms</Dialog.Trigger>
      <Dialog.Content initialFocus={titleRef}>
        <Dialog.Header>
          <Dialog.Title ref={titleRef} isFocusable>
            Full terms
          </Dialog.Title>
          <Dialog.Description>The standard agreement for household customers.</Dialog.Description>
        </Dialog.Header>
        <div className="flex flex-col gap-4">
          {CLAUSES.map((clause) => (
            <p key={clause}>
              Clause {clause}. Delivery, metering, invoicing and notice periods follow the standard agreement
              for household customers.
            </p>
          ))}
        </div>
        <Dialog.Footer showCloseButton />
      </Dialog.Content>
    </Dialog.Root>
  );
}

export function DialogLongContent() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogLongContentExample />
        </div>
        <figcaption className="text-sm">The dialog opens at its title, and the content scrolls.</figcaption>
      </figure>
    </div>
  );
}
