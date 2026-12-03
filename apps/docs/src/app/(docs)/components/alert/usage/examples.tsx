"use client";

import type { ReactElement } from "react";
import { useState } from "react";

import { Alert } from "@elmeragroup/fuse/alert";

/** A warning with its one action, which says what it did once pressed. */
export function AlertWithAction(): ReactElement {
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
