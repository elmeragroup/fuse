"use client";

import { Badge } from "@elmeragroup/fuse/badge";

export function BadgeWriteTheLabel() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge variant="destructive">Overdue</Badge>
          <Badge variant="secondary">3 meters</Badge>
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge variant="destructive">Pay now</Badge>
          <Badge variant="secondary">3</Badge>
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
