"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuLeft() {
  return (
    <div className="flex w-full justify-end">
      <NavigationMenu.Root aria-label="Self-service" side="left">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Agreements</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <ul className="grid w-64 gap-1">
                <li>
                  <NavigationMenu.Link href="#contract">Power contract</NavigationMenu.Link>
                </li>
                <li>
                  <NavigationMenu.Link href="#move">Move a contract</NavigationMenu.Link>
                </li>
                <li>
                  <NavigationMenu.Link href="#end">End a contract</NavigationMenu.Link>
                </li>
              </ul>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#profile">Profile</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>
  );
}
