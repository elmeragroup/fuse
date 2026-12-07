"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

export function TabsWriteTheLabels() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
            <Tabs.Content value="billing">Billing details.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Do</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="account">
            <Tabs.List>
              <Tabs.Trigger value="account">Your account details</Tabs.Trigger>
              <Tabs.Trigger value="password">Change password</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Account details.</Tabs.Content>
            <Tabs.Content value="password">Password settings.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Don&apos;t</figcaption>
      </figure>
    </div>
  );
}
