"use client";

import { Badge } from "@elmeragroup/fuse/badge";

export function BadgeSize() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge size="sm">3 meters</Badge>
        </div>
        <figcaption className="text-sm">Small</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge>Active</Badge>
        </div>
        <figcaption className="text-sm">Default</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Badge size="lg">Active</Badge>
        </div>
        <figcaption className="text-sm">Large</figcaption>
      </figure>
    </div>
  );
}
