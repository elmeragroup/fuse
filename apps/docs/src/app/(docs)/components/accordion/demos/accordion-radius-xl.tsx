"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionRadiusXl() {
  return (
    <Accordion.Root radius="xl" defaultValue={["solar-panels"]}>
      <Accordion.Item value="solar-panels">
        <Accordion.Header>
          <Accordion.Trigger>Solar panels</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Sell the power you do not use at the spot price.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="car-charging">
        <Accordion.Header>
          <Accordion.Trigger>Car charging</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Charge the car in the cheapest hours of the night.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="heat-pump">
        <Accordion.Header>
          <Accordion.Trigger>Heat pump</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Lower the heating while the price is at its highest.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
