"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

export function TabsOrientation() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="delivery" orientation="vertical" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="delivery">Delivery</Tabs.Trigger>
              <Tabs.Trigger value="meter">Meter point</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="delivery">Delivery window is weekdays from 08:00 to 16:00.</Tabs.Content>
            <Tabs.Content value="meter">Meter 735999123 is the settlement point.</Tabs.Content>
            <Tabs.Content value="billing">Invoices are issued at the start of each month.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Vertical tabs stand in a column beside their panel.</figcaption>
      </figure>
    </div>
  );
}
