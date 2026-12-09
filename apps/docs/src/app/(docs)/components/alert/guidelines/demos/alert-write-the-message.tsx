"use client";

import { Alert } from "@elmeragroup/fuse/alert";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function AlertWriteTheMessage() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do">
        <Alert.Root role="none" variant="destructive" className="w-full">
          <Alert.Title>Two meters are offline</Alert.Title>
          <Alert.Description>Billing for those sites is paused until they reconnect.</Alert.Description>
        </Alert.Root>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Alert.Root role="none" variant="destructive" className="w-full">
          <Alert.Title>Error</Alert.Title>
          <Alert.Description>Something went wrong.</Alert.Description>
        </Alert.Root>
      </DoDontCard>
    </DoDontGrid>
  );
}
