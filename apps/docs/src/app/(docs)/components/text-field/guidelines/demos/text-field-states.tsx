"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

export function TextFieldStates() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Kundenummer" defaultValue="204117" isReadOnly />
          </div>
        </div>
        <figcaption className="text-sm">Read only</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Firmanavn" isDisabled />
          </div>
        </div>
        <figcaption className="text-sm">Disabled</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" defaultValue="707057500012345678" isPending />
          </div>
        </div>
        <figcaption className="text-sm">Checking</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" defaultValue="707057500012345678" isSuccess />
          </div>
        </div>
        <figcaption className="text-sm">Verified</figcaption>
      </figure>
    </div>
  );
}
