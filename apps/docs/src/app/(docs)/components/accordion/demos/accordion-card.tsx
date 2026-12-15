"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionCard() {
  return (
    <Accordion.Root variant="card" defaultValue={["electricity-plan"]}>
      <Accordion.Item value="electricity-plan">
        <Accordion.Header>
          <Accordion.Trigger>Electricity plan</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Spot price with a fixed monthly fee.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="payment">
        <Accordion.Header>
          <Accordion.Trigger>Payment</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Invoices are paid by direct debit on the 20th.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="moving">
        <Accordion.Header>
          <Accordion.Trigger>Moving house</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Tell us your new address two weeks before you move.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
