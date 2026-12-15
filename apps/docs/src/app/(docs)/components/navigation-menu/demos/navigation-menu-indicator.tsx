"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuIndicator() {
  return (
    <NavigationMenu.Root aria-label="Energy advice">
      <NavigationMenu.List>
        <NavigationMenu.Item>
          <NavigationMenu.Trigger>
            Advice
            <NavigationMenu.Indicator />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <ul className="grid w-64 gap-1">
              <li>
                <NavigationMenu.Link href="#heating">Heating</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#insulation">Insulation</NavigationMenu.Link>
              </li>
              <li>
                <NavigationMenu.Link href="#smart-home">Smart home</NavigationMenu.Link>
              </li>
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#calculator">Savings calculator</NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
}
