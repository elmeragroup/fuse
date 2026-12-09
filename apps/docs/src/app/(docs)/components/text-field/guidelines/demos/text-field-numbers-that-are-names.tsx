"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

export function TextFieldNumbersThatAreNames() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="max-w-sm w-full">
            <TextField label="Kundenummer" filter="numeric" />
          </div>
        </div>
        <figcaption className="text-sm">Paste 912 34 567 here: the spaces are dropped.</figcaption>
      </figure>
    </div>
  );
}
