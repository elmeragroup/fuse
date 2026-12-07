"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

export function TextFieldWriteTheLabelHelpAndError() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" description="18 sifre. Står på fakturaen." />
          </div>
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField aria-label="Målepunkt-ID" placeholder="Målepunkt-ID (18 sifre)" />
          </div>
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField
              label="Målepunkt-ID"
              defaultValue="70705750001"
              isInvalid
              errorMessage="Skriv inn alle 18 sifrene."
            />
          </div>
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <div lang="nb" className="w-full">
            <TextField
              label="Målepunkt-ID"
              defaultValue="70705750001"
              isInvalid
              errorMessage="Ugyldig verdi."
            />
          </div>
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
