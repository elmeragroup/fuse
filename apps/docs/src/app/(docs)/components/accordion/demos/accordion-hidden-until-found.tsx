"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionHiddenUntilFound() {
  return (
    <Accordion.Root hiddenUntilFound>
      <Accordion.Item value="installation">
        <Accordion.Header>
          <Accordion.Trigger>Installation</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>A certified electrician installs the charger.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="warranty">
        <Accordion.Header>
          <Accordion.Trigger>Warranty</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>
          The charger has a five-year warranty that covers parts and labor.
        </Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
