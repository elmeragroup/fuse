"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionDisabledItem() {
  return (
    <Accordion.Root defaultValue={["opening-hours"]}>
      <Accordion.Item value="opening-hours">
        <Accordion.Header>
          <Accordion.Trigger>Opening hours</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Weekdays from 8 to 16.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="phone-support">
        <Accordion.Header>
          <Accordion.Trigger>Phone support</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Call us about invoices and agreements.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="chat" disabled>
        <Accordion.Header>
          <Accordion.Trigger>Chat</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Chat is closed during the system update.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
