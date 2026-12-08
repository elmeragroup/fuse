"use client";

import { Button } from "@elmeragroup/fuse/button";
import { Loader } from "@elmeragroup/fuse/loader";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function LoadingDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <Button variant="outline" isPending>
          Reload invoices
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Button variant="outline" disabled>
          Please wait
        </Button>
      </DoDontCard>
      <DoDontCard tone="do">
        <div aria-busy="true" className="flex w-full flex-col gap-2 rounded-lg bg-card p-4">
          <Skeleton className="h-2 w-2/5" />
          <Skeleton className="h-2 w-4/5" />
          <Skeleton className="h-2 w-3/5" />
        </div>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Loader size="medium" />
      </DoDontCard>
    </DoDontGrid>
  );
}
