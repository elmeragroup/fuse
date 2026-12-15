"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionRadiusLg() {
  return (
    <Accordion.Root radius="lg" defaultValue={["meter-readings"]}>
      <Accordion.Item value="meter-readings">
        <Accordion.Header>
          <Accordion.Trigger>Meter readings</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>The meter sends a reading every hour.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="usage-history">
        <Accordion.Header>
          <Accordion.Trigger>Usage history</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Compare each month with the same month last year.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="price-alerts">
        <Accordion.Header>
          <Accordion.Trigger>Price alerts</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Get a message when the price passes your limit.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
