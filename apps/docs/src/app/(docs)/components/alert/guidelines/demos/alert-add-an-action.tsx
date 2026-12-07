"use client";

import type { ReactElement } from "react";
import { useState } from "react";

import { Alert } from "@elmeragroup/fuse/alert";

/** A warning with its one action, which says what it did once pressed. */
function AlertWithAction(): ReactElement {
  const [retried, setRetried] = useState(false);
  return (
    <Alert.Root
      role="none"
      variant="warning"
      className="max-w-lg w-full"
      actionLabel="Retry sync"
      onAction={() => setRetried(true)}>
      <Alert.Title>Sync delayed</Alert.Title>
      <Alert.Description>
        {retried ? "Retry requested." : "Facility data is more than an hour old."}
      </Alert.Description>
    </Alert.Root>
  );
}

export function AlertAddAnAction() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <AlertWithAction />
        </div>
        <figcaption className="text-sm">A warning with one action at its end.</figcaption>
      </figure>
    </div>
  );
}
