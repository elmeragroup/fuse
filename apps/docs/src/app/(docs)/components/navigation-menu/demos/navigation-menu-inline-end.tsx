"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuInlineEnd() {
  return (
    <NavigationMenu.Root aria-label="Electric car" side="inline-end">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Charging</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#home-charger">Home charger</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#smart-charging">Smart charging</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#map">Charging map</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#prices">Prices</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
