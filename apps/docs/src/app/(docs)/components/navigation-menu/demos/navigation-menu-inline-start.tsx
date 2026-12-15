"use client";

import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";

export function NavigationMenuInlineStart() {
  return (
    <div className="flex w-full justify-end">
      <NavigationMenu.Root aria-label="Solar" side="inline-start">
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Solar panels</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <ul className="grid w-64 gap-1">
                <li>
                  <NavigationMenu.Link href="#roof">Roof check</NavigationMenu.Link>
                </li>
                <li>
                  <NavigationMenu.Link href="#installation">Installation</NavigationMenu.Link>
                </li>
                <li>
                  <NavigationMenu.Link href="#surplus">Sell surplus power</NavigationMenu.Link>
                </li>
              </ul>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#financing">Financing</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>
  );
}
