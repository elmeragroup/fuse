"use client";

import { Tabs } from "@elmeragroup/fuse/tabs";

import { DoDontCard, DoDontGrid } from "../../../../../../components/do-dont-card";

export function TabsWriteTheLabels() {
  return (
    <DoDontGrid caseWidth="wide">
      <DoDontCard tone="do">
        <Tabs.Root defaultValue="account" className="min-w-0">
          <Tabs.List variant="line">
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
        <Tabs.Root defaultValue="account" className="min-w-0">
          <Tabs.List variant="line">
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
