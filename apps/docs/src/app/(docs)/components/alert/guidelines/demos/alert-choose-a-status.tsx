"use client";

import { Alert } from "@elmeragroup/fuse/alert";

export function AlertChooseAStatus() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" className="max-w-lg w-full">
            <Alert.Title>Scheduled maintenance</Alert.Title>
            <Alert.Description>Read-only access tonight from 22:00 to 23:00.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Default</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="info" className="max-w-lg w-full">
            <Alert.Title>New prices from 1 November</Alert.Title>
            <Alert.Description>The change shows on your next invoice.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Info</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="success" className="max-w-lg w-full">
            <Alert.Title>All meters reporting</Alert.Title>
            <Alert.Description>Last sync completed two minutes ago.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Success</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="warning" className="max-w-lg w-full">
            <Alert.Title>Sync delayed</Alert.Title>
            <Alert.Description>Facility data is more than an hour old.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Warning</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="destructive" className="max-w-lg w-full">
            <Alert.Title>Two meters are offline</Alert.Title>
            <Alert.Description>Billing for those sites is paused until they reconnect.</Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Destructive</figcaption>
      </figure>
    </div>
  );
}
