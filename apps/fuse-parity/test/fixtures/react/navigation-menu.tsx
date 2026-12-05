import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the navigation menus of `../effect/navigation-menu.ts`.

/**
 * Renders React Fuse's NavigationMenu, as `mountNavigationMenu` draws the adapter's.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="products">
            <NavigationMenu.Trigger>
              Products
              <NavigationMenu.Indicator />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#electricity">Electricity</NavigationMenu.Link>
              <NavigationMenu.Link href="#gas">Gas</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#about" active>
              About
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );

/**
 * Renders React Fuse's NavigationMenu with a submenu, as `mountNavigationMenuNested` draws the
 * adapter's: a "Site" menu whose Products panel holds an Electricity link, a vertical Root that opens
 * to the right with a Business and a Homes trigger, and a Gas link, then a Services trigger.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuNestedOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="products">
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#electricity">Electricity</NavigationMenu.Link>
              <NavigationMenu.Root orientation="vertical" side="right" align="end">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="business">
                    <NavigationMenu.Trigger>Business</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#contracts">Power contracts</NavigationMenu.Link>
                      <NavigationMenu.Link href="#hedging">Hedging</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                  <NavigationMenu.Item value="homes">
                    <NavigationMenu.Trigger>Homes</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#spot">Spot</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
              </NavigationMenu.Root>
              <NavigationMenu.Link href="#gas">Gas</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );

/**
 * Renders React Fuse's NavigationMenu with an inline Root, as `mountNavigationMenuInline` draws the
 * adapter's: a "Site" menu whose Audiences panel holds a vertical inline Root with Homes open by
 * default, whose panel has a Spot price and a Variable link, and Businesses, whose panel has a Fixed
 * price link, then a Services trigger.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuInlineOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="audiences">
            <NavigationMenu.Trigger>Audiences</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Root orientation="vertical" inline defaultValue="homes">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="homes">
                    <NavigationMenu.Trigger>Homes</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#spot">Spot price</NavigationMenu.Link>
                      <NavigationMenu.Link href="#variable">Variable</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                  <NavigationMenu.Item value="businesses">
                    <NavigationMenu.Trigger>Businesses</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#fixed">Fixed price</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
                <NavigationMenu.Viewport />
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );
