"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuAlignEnd() {
  return (
    <NavigationMenu.Root aria-label="Business customers" align="end">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Solutions</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#contracts">Power contracts</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#reporting">Energy reporting</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#fleet">Fleet charging</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#sales">Contact sales</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
