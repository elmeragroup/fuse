"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuTop() {
  return (
    <NavigationMenu.Root aria-label="Company" side="top">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>About us</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#careers">Careers</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#press">Press</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#sustainability">Sustainability</NavigationMenu.Link>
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
