// React Fuse drawing what the Effect UI fixture in `effect/item.ts` draws, as the oracle for
// elements and looks.
import { Item } from "@elmeragroup/fuse/item";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { ItemFixtureOptions } from "../effect/item";
import { renderIn } from "../render-in";

/**
 * Renders React Fuse's Item rows, as `mountItems` draws the adapter's.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderItemsOracle = (options: ItemFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ width: "360px" }}>
      <Item.Group variant={options.group} aria-label="Addresses">
        <Item.Root variant="outline" size="sm">
          <Item.Media variant="icon">●</Item.Media>
          <Item.Content>
            <Item.Title>Storgata 1</Item.Title>
            <Item.Description>Main address</Item.Description>
          </Item.Content>
          <Item.Actions>Active</Item.Actions>
        </Item.Root>
        <Item.Separator />
        <Item.Root variant="outline" size="sm" render={<a href="#kirkeveien" />}>
          <Item.Content>
            <Item.Title>Kirkeveien 22</Item.Title>
          </Item.Content>
        </Item.Root>
      </Item.Group>
      <Item.Root variant="muted">
        <Item.Header>Order 1042</Item.Header>
        <Item.Content>
          <Item.Title>Order</Item.Title>
        </Item.Content>
        <Item.Footer mode="visible">Delivered</Item.Footer>
      </Item.Root>
      <Item.Separator />
    </div>,
    theme
  );
