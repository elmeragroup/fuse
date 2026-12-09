"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

export function TextFieldChooseAVariant() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Fornavn" />
          </div>
        </div>
        <figcaption className="text-sm">Default</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div className="w-full">
            <TextField variant="card" label="Annual usage" description="Estimated kWh" placeholder="0" />
          </div>
        </div>
        <figcaption className="text-sm">Card</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div className="w-full">
            <TextField variant="inline" label="Reference" defaultValue="Cabin" />
          </div>
        </div>
        <figcaption className="text-sm">Inline</figcaption>
      </figure>
    </div>
  );
}
