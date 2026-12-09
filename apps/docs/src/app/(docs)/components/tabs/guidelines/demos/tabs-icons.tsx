"use client";

import { Lock, User } from "@elmeragroup/fuse/icons";
import { Tabs } from "@elmeragroup/fuse/tabs";

export function TabsIcons() {
  return (
    <div className="max-w-xl grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Tabs.Root defaultValue="account" className="max-w-md w-full">
            <Tabs.List>
              <Tabs.Trigger value="account">
                <User data-icon="inline-start" aria-hidden />
                Account
              </Tabs.Trigger>
              <Tabs.Trigger value="password">
                <Lock data-icon="inline-start" aria-hidden />
                Password
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="account">Contact and billing details for the account holder.</Tabs.Content>
            <Tabs.Content value="password">Password changes take effect on the next sign-in.</Tabs.Content>
          </Tabs.Root>
        </div>
        <figcaption className="text-sm">An icon before each label.</figcaption>
      </figure>
    </div>
  );
}
