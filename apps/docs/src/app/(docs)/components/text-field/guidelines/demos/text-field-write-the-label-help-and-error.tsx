"use client";

import { TextField } from "@elmeragroup/fuse/text-field";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function TextFieldWriteTheLabelHelpAndError() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <div lang="nb" className="w-full">
          <TextField label="Målepunkt-ID" description="18 sifre. Står på fakturaen." />
        </div>
      </DoDontCard>
      <DoDontCard tone="dont">
        <div lang="nb" className="w-full">
          <TextField aria-label="Målepunkt-ID" placeholder="Målepunkt-ID (18 sifre)" />
        </div>
      </DoDontCard>
      <DoDontCard tone="do">
        <div lang="nb" className="w-full">
          <TextField
            label="Målepunkt-ID"
            defaultValue="70705750001"
            isInvalid
            errorMessage="Skriv inn alle 18 sifrene."
          />
        </div>
      </DoDontCard>
      <DoDontCard tone="dont">
        <div lang="nb" className="w-full">
          <TextField
            label="Målepunkt-ID"
            defaultValue="70705750001"
            isInvalid
            errorMessage="Ugyldig verdi."
          />
        </div>
      </DoDontCard>
    </DoDontGrid>
  );
}
