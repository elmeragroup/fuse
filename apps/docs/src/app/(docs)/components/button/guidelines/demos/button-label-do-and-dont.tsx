"use client";

import { Button } from "@elmeragroup/fuse/button";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function ButtonLabelDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do" caption="Name the action with a verb and its object.">
        <Button>Confirm move</Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Write OK, Yes or Submit.">
        <Button>OK</Button>
      </DoDontCard>
    </DoDontGrid>
  );
}
