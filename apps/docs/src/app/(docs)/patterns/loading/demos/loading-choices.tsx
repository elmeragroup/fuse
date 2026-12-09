"use client";

import { Button } from "@elmeragroup/fuse/button";
import { Loader } from "@elmeragroup/fuse/loader";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

export function LoadingChoices() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div aria-busy="true" className="flex flex-col gap-3 rounded-lg border p-3">
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <Skeleton className="size-6 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-2 w-3/5" />
                <Skeleton className="h-2 w-2/5" />
              </div>
            </div>
          ))}
        </div>
        <figcaption className="text-sm text-muted-foreground">Skeleton</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex h-full min-h-16 items-center justify-center rounded-lg border p-3">
          <Loader size="medium" />
        </div>
        <figcaption className="text-sm text-muted-foreground">Loader</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex h-full min-h-16 items-center justify-center rounded-lg border p-3">
          <Button variant="outline" isPending>
            Reload invoices
          </Button>
        </div>
        <figcaption className="text-sm text-muted-foreground">Button with isPending</figcaption>
      </figure>
    </div>
  );
}
