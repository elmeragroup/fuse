"use client";

import { Alert } from "@elmeragroup/fuse/alert";
import { Empty } from "@elmeragroup/fuse/empty";

export function EmptyDoAndDont() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-32 items-center justify-center rounded-lg border p-3">
          <Empty.Root>
            <Empty.Header>
              <Empty.Title>No invoices match “2025”</Empty.Title>
              <Empty.Description>Try another year, or clear the filters.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        </div>
        <figcaption className="text-sm">
          Do: repeat what people searched for, and say what to try next.
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-32 items-center justify-center rounded-lg border p-3">
          <Empty.Root>
            <Empty.Header>
              <Empty.Title>No data</Empty.Title>
            </Empty.Header>
          </Empty.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t: write a generic “No data” with no way out.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-32 items-center rounded-lg border p-3">
          <Alert.Root
            variant="destructive"
            role="status"
            className="w-full"
            actionLabel="Try again"
            onAction={() => undefined}>
            <Alert.Title level={4}>We couldn&apos;t load your invoices</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Do: say a load failed, and offer Try again.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-32 items-center justify-center rounded-lg border p-3">
          <Empty.Root>
            <Empty.Header>
              <Empty.Title>No invoices yet</Empty.Title>
              <Empty.Description>Your invoices will appear here.</Empty.Description>
            </Empty.Header>
          </Empty.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t: show an empty state when the load failed.</figcaption>
      </figure>
    </div>
  );
}
