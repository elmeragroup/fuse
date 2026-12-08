"use client";

import { Alert } from "@elmeragroup/fuse/alert";
import { Empty } from "@elmeragroup/fuse/empty";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function EmptyDoAndDont() {
  return (
    <DoDontGrid>
      <DoDontCard tone="do" caption="Repeat what people searched for, and say what to try next.">
        <Empty.Root>
          <Empty.Header>
            <Empty.Title>No invoices match “2025”</Empty.Title>
            <Empty.Description>Try another year, or clear the filters.</Empty.Description>
          </Empty.Header>
        </Empty.Root>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Write a generic “No data” with no way out.">
        <Empty.Root>
          <Empty.Header>
            <Empty.Title>No data</Empty.Title>
          </Empty.Header>
        </Empty.Root>
      </DoDontCard>
      <DoDontCard tone="do" caption="Say a load failed, and offer Try again.">
        <Alert.Root
          variant="destructive"
          role="status"
          className="w-full"
          actionLabel="Try again"
          onAction={() => undefined}>
          <Alert.Title level={4}>We couldn&apos;t load your invoices</Alert.Title>
        </Alert.Root>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Show an empty state when the load failed.">
        <Empty.Root>
          <Empty.Header>
            <Empty.Title>No invoices yet</Empty.Title>
            <Empty.Description>Your invoices will appear here.</Empty.Description>
          </Empty.Header>
        </Empty.Root>
      </DoDontCard>
    </DoDontGrid>
  );
}
