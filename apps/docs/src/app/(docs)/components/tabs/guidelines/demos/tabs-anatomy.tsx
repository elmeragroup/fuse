"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

export function TabsAnatomy() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="account" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="account">Account</Tabs.Trigger>
              <Tabs.Trigger value="password">Password</Tabs.Trigger>
              <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Invoice 10041 is billed to the account holder.</Tabs.Content>
            <Tabs.Content value="password">Password changes take effect on the next sign-in.</Tabs.Content>
            <Tabs.Content value="billing">Invoices are issued at the start of each month.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Tabs with three panels. Account is open.</figcaption>
      </figure>
    </div>
  );
}
