"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuRight() {
  return (
    <NavigationMenu.Root aria-label="Housing associations" side="right">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Shared services</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#shared-charging">Shared charging</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#common-areas">Common-area power</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#billing">Billing per unit</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#board">For the board</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
