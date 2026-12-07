"use client";

import { Alert } from "@elmeragroup/fuse/alert";

export function AlertWriteTheMessage() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="destructive" className="w-full">
            <Alert.Title>Two meters are offline</Alert.Title>
            <Alert.Description>Billing for those sites is paused until they reconnect.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="destructive" className="w-full">
            <Alert.Title>Error</Alert.Title>
            <Alert.Description>Something went wrong.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
