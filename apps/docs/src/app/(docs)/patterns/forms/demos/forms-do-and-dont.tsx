"use client";

import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function FormsDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <TextField
          label="Meter point ID"
          isInvalid
          errorMessage="Enter all 18 digits of the meter point ID."
          className="w-full"
        />
      </DoDontCard>
      <DoDontCard tone="dont">
        <div className="flex w-full flex-col gap-1.5">
          <span className="text-xs text-error">Invalid input</span>
          <TextField label="Meter point ID" isInvalid className="w-full" />
        </div>
      </DoDontCard>
      <DoDontCard tone="do">
        <Button>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Button disabled>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="do">
        <TextField label="Email" defaultValue="kari@example.no" className="w-full" />
      </DoDontCard>
      <DoDontCard tone="dont">
        <TextField aria-label="Email" placeholder="Email" className="w-full" />
      </DoDontCard>
    </DoDontGrid>
  );
}
