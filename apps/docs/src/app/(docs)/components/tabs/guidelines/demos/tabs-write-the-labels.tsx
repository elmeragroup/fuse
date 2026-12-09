"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function TabsWriteTheLabels() {
  return (
    // A strip wider than its card scrolls on its own, from its first tab, and keeps the panel in
    // view. `relative` makes the strip the tabs' offset parent, which Tabs measures from to scroll a
    // tab into view.
    <DoDontGrid caseWidth="wide">
      <DoDontCard tone="do">
        <Tabs.Root defaultValue="account" className="max-w-full">
          <Tabs.List variant="line" className="relative max-w-full justify-start overflow-x-auto">
            <Tabs.Trigger value="account">Account</Tabs.Trigger>
            <Tabs.Trigger value="password">Password</Tabs.Trigger>
            <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="account">Account details.</Tabs.Content>
          <Tabs.Content value="password">Password settings.</Tabs.Content>
          <Tabs.Content value="billing">Billing details.</Tabs.Content>
        </Tabs.Root>
      </DoDontCard>
      <DoDontCard tone="dont">
        <Tabs.Root defaultValue="account" className="max-w-full">
          <Tabs.List variant="line" className="relative max-w-full justify-start overflow-x-auto">
            <Tabs.Trigger value="account">Your account details</Tabs.Trigger>
            <Tabs.Trigger value="password">Change password</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="account">Account details.</Tabs.Content>
          <Tabs.Content value="password">Password settings.</Tabs.Content>
        </Tabs.Root>
      </DoDontCard>
    </DoDontGrid>
  );
}
