"use client";

import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

type DialogSizeProps = {
  size: "sm" | "md" | "4xl";
  /** The trigger's label. */
  label: string;
};

/** A dialog at one width. */
function DialogSizeExample({ size, label }: DialogSizeProps): ReactElement {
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

export function DialogSize() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogSizeExample size="sm" label="Open a small dialog" />
        </div>
        <figcaption className="text-sm">sm</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogSizeExample size="md" label="Open a default dialog" />
        </div>
        <figcaption className="text-sm">md</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <DialogSizeExample size="4xl" label="Open a wide dialog" />
        </div>
        <figcaption className="text-sm">4xl</figcaption>
      </figure>
    </div>
  );
}
