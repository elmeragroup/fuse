"use client";

import { useRef, useState } from "react";

import { ConfirmButton } from "@elmeragroup/fuse/confirm-button";

const RECIPIENTS = ["kari@example.no", "ola@example.no", "regnskap@example.no"];

export function SecondPress() {
  const [recipients, setRecipients] = useState(RECIPIENTS);
  const list = useRef<HTMLUListElement>(null);

  function remove(recipient: string) {
    // The button goes with its row, so focus moves to the list first.
    list.current?.focus();
    setRecipients((current) => current.filter((item) => item !== recipient));
  }

  return (
    <ul
      ref={list}
      tabIndex={-1}
      aria-label="Invoice copies"
      className="max-w-sm text-sm flex w-full flex-col gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring">
      {recipients.map((recipient) => (
        <li
          key={recipient}
          className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
          <span>{recipient}</span>
          <ConfirmButton
            size="sm"
            variant="outline"
            aria-label={`Remove ${recipient}`}
            armedChildren="Press again to remove"
            armedAriaLabel={`Press again to remove ${recipient}`}
            onConfirm={() => remove(recipient)}>
            Remove
          </ConfirmButton>
        </li>
      ))}
    </ul>
  );
}
