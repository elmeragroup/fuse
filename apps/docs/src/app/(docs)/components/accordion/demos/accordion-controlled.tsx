"use client";

import { useState } from "react";

import { Accordion } from "@elmeragroup/fuse/accordion";
import { Button } from "@elmeragroup/fuse/button";

const ALL = ["meter-address", "invoice-address", "contact-person"] as const;

export function AccordionControlled() {
  const [value, setValue] = useState<string[]>(["meter-address"]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setValue([...ALL])}>
          Open all
        </Button>
        <Button variant="outline" onClick={() => setValue([])}>
          Close all
        </Button>
      </div>
      <Accordion.Root multiple value={value} onValueChange={setValue}>
        <Accordion.Item value="meter-address">
          <Accordion.Header>
            <Accordion.Trigger>Meter address</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>The address the meter is installed at.</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="invoice-address">
          <Accordion.Header>
            <Accordion.Trigger>Invoice address</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>The address the paper invoices go to.</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="contact-person">
          <Accordion.Header>
            <Accordion.Trigger>Contact person</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>The person we call about the agreement.</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  );
}
