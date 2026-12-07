"use client";

import { Button } from "@elmeragroup/fuse/button";

export function ButtonLabelDoAndDont() {
  return (
    <div className="max-w-lg sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button>Confirm move</Button>
        </div>
        <figcaption className="text-sm">Do: name the action with a verb and its object.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button>OK</Button>
        </div>
        <figcaption className="text-sm">Don&apos;t: write OK, Yes or Submit.</figcaption>
      </figure>
    </div>
  );
}
