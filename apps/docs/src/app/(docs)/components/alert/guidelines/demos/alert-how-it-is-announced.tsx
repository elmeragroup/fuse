"use client";

import { Alert } from "@elmeragroup/fuse/alert";

export function AlertHowItIsAnnounced() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root variant="destructive" className="w-full">
            <Alert.Title>Payment failed</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Interrupts</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="status" variant="info" className="w-full">
            <Alert.Title>Draft saved</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Waits its turn</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" className="w-full">
            <Alert.Title>Scheduled maintenance</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Not announced</figcaption>
      </figure>
    </div>
  );
}
