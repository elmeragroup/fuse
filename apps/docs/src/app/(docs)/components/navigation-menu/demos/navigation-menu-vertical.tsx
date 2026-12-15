"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuVertical() {
  return (
    <NavigationMenu.Root aria-label="Settings" orientation="vertical" side="right">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Notifications</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#email">Email</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#text">Text messages</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#alerts">Price alerts</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#language">Language</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
