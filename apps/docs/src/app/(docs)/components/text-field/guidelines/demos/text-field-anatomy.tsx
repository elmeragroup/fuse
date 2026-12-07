"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

export function TextFieldAnatomy() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="max-w-sm w-full">
            <TextField
              label="E-post"
              description="Vi sender kvitteringer hit."
              defaultValue="kari"
              isInvalid
              errorMessage="Skriv hele e-postadressen, for eksempel kari@firma.no."
            />
          </div>
        </div>
        <figcaption className="text-sm">A text field with its description and an error.</figcaption>
      </figure>
    </div>
  );
}
