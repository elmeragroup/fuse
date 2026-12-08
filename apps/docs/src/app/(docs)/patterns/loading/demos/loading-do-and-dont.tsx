"use client";

import { Button } from "@elmeragroup/fuse/button";
import { Loader } from "@elmeragroup/fuse/loader";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function LoadingDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do" caption="Keep the label and set isPending.">
        <Button variant="outline" isPending>
          Reload invoices
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Disable the button and swap its label.">
        <Button variant="outline" disabled>
          Please wait
        </Button>
      </DoDontCard>
      <DoDontCard tone="do" caption="Load each region in place, in its shape.">
        <div aria-busy="true" className="flex w-full flex-col gap-2">
          <Skeleton className="h-2 w-2/5" />
          <Skeleton className="h-2 w-4/5" />
          <Skeleton className="h-2 w-3/5" />
        </div>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Cover the page with one spinner.">
        <Loader size="medium" />
      </DoDontCard>
    </DoDontGrid>
  );
}
