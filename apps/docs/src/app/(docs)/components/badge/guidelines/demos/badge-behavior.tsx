"use client";

import { Badge } from "@elmeragroup/fuse/badge";

export function BadgeBehavior() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge variant="success">Paid</Badge>
        </div>
        <figcaption className="text-sm">No states</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <span className="text-sm flex flex-col gap-1">
            <span className="font-medium">Invoice 1042</span>
            <span className="text-muted-foreground">
              Due 1 December <Badge variant="soft-warning">Due soon</Badge>
            </span>
          </span>
        </div>
        <figcaption className="text-sm">Sits in text</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge variant="destructive">Overdue</Badge>
          <Badge variant="destructive" lang="fi">
            Erääntynyt
          </Badge>
        </div>
        <figcaption className="text-sm">Fits its words</figcaption>
      </figure>
    </div>
  );
}
