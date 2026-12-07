"use client";

import { Button } from "@elmeragroup/fuse/button";
import { Loader } from "@elmeragroup/fuse/loader";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

export function LoadingDoAndDont() {
  return (
    <div className="max-w-lg sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">
          <Button variant="outline" isPending>
            Reload invoices
          </Button>
        </div>
        <figcaption className="text-sm">Do: keep the label and set isPending.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">
          <Button variant="outline" disabled>
            Please wait
          </Button>
        </div>
        <figcaption className="text-sm">Don&apos;t: disable the button and swap its label.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div aria-busy="true" className="flex min-h-24 flex-col justify-center gap-2 rounded-lg border p-3">
          <Skeleton className="h-2 w-2/5" />
          <Skeleton className="h-2 w-4/5" />
          <Skeleton className="h-2 w-3/5" />
        </div>
        <figcaption className="text-sm">Do: load each region in place, in its shape.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border bg-muted p-3">
          <Loader size="medium" />
        </div>
        <figcaption className="text-sm">Don&apos;t: cover the page with one spinner.</figcaption>
      </figure>
    </div>
  );
}
