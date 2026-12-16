"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuAlignCenter() {
  return (
    <NavigationMenu.Root aria-label="Help center" align="center">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>Guides</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#meter">Read your meter</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#invoice">Understand your invoice</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#moving">Moving house</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#contact">Contact us</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
