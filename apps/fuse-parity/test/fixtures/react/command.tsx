import { useState } from "react";
import type { ReactElement } from "react";

import { Command } from "@elmeragroup/fuse/command";
import { CommandVirtual } from "@elmeragroup/fuse/command-virtual";
import { Kbd } from "@elmeragroup/fuse/kbd";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { COMMAND_ITEMS, METER_POINTS } from "../effect/command";
import type { CommandFixtureOptions } from "../effect/command";
import { renderIn } from "../render-in";

// React Fuse drawing the palettes of `../effect/command.ts`.

type Entry = (typeof COMMAND_ITEMS)[number];

/** The home page's search: the input, the empty message, the rows and the footer's hints. */
function HomeSearch(): ReactElement {
  return (
    <>
      <Command.Input />
      <Command.Empty />
      <Command.List>
        {(entry: Entry) =>
          "page" in entry ? (
            <Command.PageTrigger key={entry.value} value={entry} page={entry.page}>
              {entry.label}
            </Command.PageTrigger>
          ) : (
            <Command.Item key={entry.value} value={entry} aria-keyshortcuts="Alt+I">
              {entry.label}
              <Command.Shortcut>
                <Kbd>Alt</Kbd>
                <Kbd>I</Kbd>
              </Command.Shortcut>
            </Command.Item>
          )
        }
      </Command.List>
      <Command.Footer>
        <Command.NavigateHint />
        <Command.SelectHint />
        <Command.CloseHint />
      </Command.Footer>
    </>
  );
}

function CommandOracle({ palette }: CommandFixtureOptions): ReactElement {
  const [open, setOpen] = useState(false);
  if (palette === "virtual")
    return (
      <Command.Root items={METER_POINTS} virtualized itemToStringValue={(item) => item.label}>
        <Command.Input aria-label="Meter points" />
        <Command.List render={<CommandVirtual.List />}>
          {(item: (typeof METER_POINTS)[number]) => <Command.Item value={item}>{item.label}</Command.Item>}
        </Command.List>
      </Command.Root>
    );
  const page = (
    <Command.Page id="home" label="Commands" items={COMMAND_ITEMS} itemToStringValue={(item) => item.label}>
      <HomeSearch />
    </Command.Page>
  );
  if (palette === "inline") return <Command.Root defaultPages={["home"]}>{page}</Command.Root>;
  return (
    <Command.Root defaultPages={["home"]} open={open} onOpenChange={setOpen}>
      <Command.Trigger>Open palette</Command.Trigger>
      <Command.Content>{page}</Command.Content>
    </Command.Root>
  );
}

/**
 * Renders React Fuse's Command, as `mountCommand` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCommandOracle = (options: CommandFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <CommandOracle {...options} />
    </LocaleProvider>,
    theme
  );
