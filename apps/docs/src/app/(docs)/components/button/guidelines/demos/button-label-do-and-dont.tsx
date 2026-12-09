"use client";

import { Button } from "@elmeragroup/fuse/button";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function ButtonLabelDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <Button>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Button>OK</Button>
      </DoDontCard>
    </DoDontGrid>
  );
}
