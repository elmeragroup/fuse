"use client";

import { useRef } from "react";
import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

/** A dialog with every part: title, description, footer actions and the corner close button. */
export function DialogAnatomy(): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Move the meter reading</Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Move the meter reading</Dialog.Title>
          <Dialog.Description>
            The reading is copied to the new address and the old contract is closed.
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="outline" />}>Cancel</Dialog.Close>
          <Button>Move reading</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

type DialogSizeProps = {
  size: "sm" | "md" | "4xl";
  /** The trigger's label. */
  label: string;
};

/** A dialog at one width. */
export function DialogSize({ size, label }: DialogSizeProps): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>{label}</Dialog.Trigger>
      <Dialog.Content size={size}>
        <Dialog.Header>
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Description>This dialog is {size} at its widest.</Dialog.Description>
        </Dialog.Header>
      </Dialog.Content>
    </Dialog.Root>
  );
}

/** A dialog that closes from a footer button instead of the corner. */
export function DialogFooterClose(): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Cancel the contract</Dialog.Trigger>
      <Dialog.Content showCloseButton={false}>
        <Dialog.Header>
          <Dialog.Title>Cancel the contract</Dialog.Title>
          <Dialog.Description>
            The contract ends on the last day of the current notice period.
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer showCloseButton>
          <Button>Cancel contract</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

const CLAUSES = Array.from({ length: 24 }, (_, index) => index + 1);

/** Long content that opens at its title and scrolls. */
export function DialogLongContent(): ReactElement {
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

type DialogTitleExampleProps = {
  /** The dialog's title. */
  title: string;
};

/** A dialog opened from "Move the meter reading", titled as given. */
export function DialogTitleExample({ title }: DialogTitleExampleProps): ReactElement {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<Button variant="outline" />}>Move the meter reading</Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>
            The reading is copied to the new address and the old contract is closed.
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="outline" />}>Cancel</Dialog.Close>
          <Button>Move reading</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}
