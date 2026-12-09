"use client";

import type { ReactElement, ReactNode } from "react";

import { Badge } from "@elmeragroup/fuse/badge";

/** One badge over the name of its variant. */
function Swatch({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <span className="flex flex-col items-center gap-1.5">
      {children}
      <code className="text-xs text-muted-foreground">{name}</code>
    </span>
  );
}

export function BadgeChooseAVariant() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Swatch name="default">
            <Badge>Active</Badge>
          </Swatch>
          <Swatch name="secondary">
            <Badge variant="secondary">Draft</Badge>
          </Swatch>
          <Swatch name="destructive">
            <Badge variant="destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="success">
            <Badge variant="success">Paid</Badge>
          </Swatch>
          <Swatch name="warning">
            <Badge variant="warning">Due soon</Badge>
          </Swatch>
          <Swatch name="info">
            <Badge variant="info">Scheduled</Badge>
          </Swatch>
        </div>
        <figcaption className="text-sm">Filled</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Swatch name="soft-destructive">
            <Badge variant="soft-destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="soft-success">
            <Badge variant="soft-success">Paid</Badge>
          </Swatch>
          <Swatch name="soft-warning">
            <Badge variant="soft-warning">Due soon</Badge>
          </Swatch>
          <Swatch name="soft-info">
            <Badge variant="soft-info">Scheduled</Badge>
          </Swatch>
        </div>
        <figcaption className="text-sm">Soft</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Swatch name="outline">
            <Badge variant="outline">Archived</Badge>
          </Swatch>
          <Swatch name="outline-secondary">
            <Badge variant="outline-secondary">Draft</Badge>
          </Swatch>
          <Swatch name="outline-destructive">
            <Badge variant="outline-destructive">Overdue</Badge>
          </Swatch>
          <Swatch name="outline-success">
            <Badge variant="outline-success">Paid</Badge>
          </Swatch>
          <Swatch name="outline-warning">
            <Badge variant="outline-warning">Due soon</Badge>
          </Swatch>
          <Swatch name="outline-info">
            <Badge variant="outline-info">Scheduled</Badge>
          </Swatch>
        </div>
        <figcaption className="text-sm">Outline</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Swatch name="muted">
            <Badge variant="muted">Inactive</Badge>
          </Swatch>
          <Swatch name="accent">
            <Badge variant="accent">New</Badge>
          </Swatch>
          <Swatch name="card">
            <span className="rounded-md bg-muted p-2">
              <Badge variant="card">Beta</Badge>
            </span>
          </Swatch>
        </div>
        <figcaption className="text-sm">Neutral surfaces</figcaption>
      </figure>
    </div>
  );
}
