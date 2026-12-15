"use client";

import { Accordion } from "@elmeragroup/fuse/accordion";

export function AccordionMultiple() {
  return (
    <Accordion.Root multiple defaultValue={["profile", "privacy"]}>
      <Accordion.Item value="profile">
        <Accordion.Header>
          <Accordion.Trigger>Profile</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Your name, email and phone number.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="language">
        <Accordion.Header>
          <Accordion.Trigger>Language</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>The app follows the language of your device.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="privacy">
        <Accordion.Header>
          <Accordion.Trigger>Privacy</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content>Choose what usage data you share with us.</Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  );
}
