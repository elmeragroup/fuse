"use client";

import { Badge } from "@elmeragroup/fuse/badge";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function BadgeWriteTheLabel() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <Badge variant="destructive">Overdue</Badge>
        <Badge variant="secondary">3 meters</Badge>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Badge variant="destructive">Pay now</Badge>
        <Badge variant="secondary">3</Badge>
      </DoDontCard>
    </DoDontGrid>
  );
}
