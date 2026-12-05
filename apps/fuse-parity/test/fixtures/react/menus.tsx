import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";
import { Select } from "@elmeragroup/fuse/select";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SELECT_FRUITS } from "../effect/menus";
import { renderIn } from "../render-in";

// React Fuse drawing the dropdown menu and the select of `../effect/menus.ts`.

/**
 * Renders React Fuse's DropdownMenu, as `mountDropdownMenu` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderDropdownMenuOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Group>
          <DropdownMenu.Label>Account</DropdownMenu.Label>
          <DropdownMenu.Item>
            Profile<DropdownMenu.Shortcut>⌘P</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
          <DropdownMenu.Item disabled>Settings</DropdownMenu.Item>
          <DropdownMenu.Item variant="destructive">Logout</DropdownMenu.Item>
        </DropdownMenu.Group>
        <DropdownMenu.Separator />
        <DropdownMenu.CheckboxItem checked inset>
          Show toolbar
        </DropdownMenu.CheckboxItem>
        <DropdownMenu.RadioGroup value="status">
          <DropdownMenu.RadioItem value="status">Status bar</DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="panel">Panel</DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
        <DropdownMenu.LinkItem href="#billing">Billing</DropdownMenu.LinkItem>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            <DropdownMenu.Item>Team</DropdownMenu.Item>
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
      </DropdownMenu.Content>
    </DropdownMenu.Root>,
    theme
  );

/**
 * React Fuse's select drawing what `mountSelect` draws: named "Fruit", Banana selected, a labeled
 * group of two options, a separator, a disabled option and one more.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderSelectOracle = (theme: ThemeInput = fkasPrivate) => {
  const [apple, banana, cherry, date] = SELECT_FRUITS;
  return renderIn(
    <Select.Root
      items={Object.fromEntries(SELECT_FRUITS.map(({ value, label }) => [value, label]))}
      defaultValue="banana">
      <Select.Trigger aria-label="Fruit">
        <Select.Value placeholder="Pick a fruit" />
      </Select.Trigger>
      <Select.Content>
        <Select.Group>
          <Select.Label>Tree fruit</Select.Label>
          <Select.Item value={apple.value}>{apple.label}</Select.Item>
          <Select.Item value={banana.value}>{banana.label}</Select.Item>
        </Select.Group>
        <Select.Separator />
        <Select.Item value={cherry.value} disabled>
          {cherry.label}
        </Select.Item>
        <Select.Item value={date.value}>{date.label}</Select.Item>
      </Select.Content>
    </Select.Root>,
    theme
  );
};
