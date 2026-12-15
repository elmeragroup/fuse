"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionInfodropdown() {
  return (
    <Accordion.Root variant="infodropdown" defaultValue={["price"]}>
      <Accordion.Item value="price">
        <Accordion.Header>
          <Accordion.Trigger>Price</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>The hourly spot price plus a fixed monthly fee.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="binding-period">
        <Accordion.Header>
          <Accordion.Trigger>Binding period</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>The agreement has no binding period.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="cancellation">
        <Accordion.Header>
          <Accordion.Trigger>Cancellation</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Cancel at any time with 14 days of notice.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
