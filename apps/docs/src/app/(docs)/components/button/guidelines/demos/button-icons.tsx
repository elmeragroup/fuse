"use client";

import { Button } from "@elmeragroup/fuse/button";
import { ArrowRight, Gear, Plus } from "@elmeragroup/fuse/icons";
import { Tooltip } from "@elmeragroup/fuse/tooltip";

export function ButtonIcons() {
  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button>
            <Plus data-icon="inline-start" />
            Add meter
          </Button>
        </div>
        <figcaption className="text-sm">A leading icon names the action at a glance.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Button variant="outline">
            Next
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
        <figcaption className="text-sm">A trailing icon shows where the action leads.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
          <Tooltip.Root>
            <Tooltip.Trigger render={<Button variant="outline" size="icon" aria-label="Settings" />}>
              <Gear />
            </Tooltip.Trigger>
            <Tooltip.Content>Settings</Tooltip.Content>
          </Tooltip.Root>
        </div>
        <figcaption className="text-sm">
          An icon-only button has a name and a tooltip in the same words.
        </figcaption>
      </figure>
    </div>
  );
}
