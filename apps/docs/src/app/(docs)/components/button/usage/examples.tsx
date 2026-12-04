"use client";

import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Gear } from "@elmeragroup/fuse/icons";
import { Tooltip } from "@elmeragroup/fuse/tooltip";

/** An icon-only button named Settings, with a tooltip that shows the same word. */
export function IconOnlyButton(): ReactElement {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={<Button variant="outline" size="icon" aria-label="Settings" />}>
        <Gear />
      </Tooltip.Trigger>
      <Tooltip.Content>Settings</Tooltip.Content>
    </Tooltip.Root>
  );
}
