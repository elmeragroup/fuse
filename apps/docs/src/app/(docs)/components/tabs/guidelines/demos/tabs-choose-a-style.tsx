"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

export function TabsChooseAStyle() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="overview" className="w-full">
            <Tabs.List>
              <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
              <Tabs.Trigger value="usage">Usage</Tabs.Trigger>
              <Tabs.Trigger value="invoices">Invoices</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="overview">Two meters on the contract.</Tabs.Content>
            <Tabs.Content value="usage">1 240 kWh in March.</Tabs.Content>
            <Tabs.Content value="invoices">Invoice 10041 is outstanding.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Default</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="overview" className="w-full">
            <Tabs.List variant="line">
              <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
              <Tabs.Trigger value="usage">Usage</Tabs.Trigger>
              <Tabs.Trigger value="invoices">Invoices</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="overview">Two meters on the contract.</Tabs.Content>
            <Tabs.Content value="usage">1 240 kWh in March.</Tabs.Content>
            <Tabs.Content value="invoices">Invoice 10041 is outstanding.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">Line</figcaption>
      </figure>
    </div>
  );
}
