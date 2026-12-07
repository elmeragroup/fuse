"use client";

import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";

export function FormsDoAndDont() {
  return (
    <div className="max-w-lg sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 items-center rounded-lg border p-3">
          <TextField
            label="Meter point ID"
            isInvalid
            errorMessage="Enter all 18 digits of the meter point ID."
            className="w-full"
          />
        </div>
        <figcaption className="text-sm">Do: put the error under its control and say what to do.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-28 flex-col justify-center gap-1.5 rounded-lg border p-3">
          <span className="text-xs text-error">Invalid input</span>
          <TextField label="Meter point ID" isInvalid className="w-full" />
        </div>
        <figcaption className="text-sm">
          Don&apos;t: rely on a red border or a message far from the field.
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button>Confirm move</Button>
        </div>
        <figcaption className="text-sm">Do: keep submit enabled.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button disabled>Confirm move</Button>
        </div>
        <figcaption className="text-sm">Don&apos;t: disable submit until the form is valid.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center rounded-lg border p-3">
          <TextField label="Email" defaultValue="kari@example.no" className="w-full" />
        </div>
        <figcaption className="text-sm">Do: keep the label above the control.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center rounded-lg border p-3">
          <TextField aria-label="Email" placeholder="Email" className="w-full" />
        </div>
        <figcaption className="text-sm">Don&apos;t: use a placeholder as the label.</figcaption>
      </figure>
    </div>
  );
}
