import { useState } from "react";
import type { ReactElement } from "react";

import { Tabs } from "@elmeragroup/fuse/tabs";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { TABS_SECTIONS } from "../effect/tabs";
import type { TabsFixtureOptions } from "../effect/tabs";
import { renderIn } from "../render-in";

// React Fuse drawing the tabs of `../effect/tabs.ts`.

function TabsOracle(options: TabsFixtureOptions): ReactElement {
  const [value, setValue] = useState<string>(options.value);
  return (
    <Tabs.Root value={value} onValueChange={setValue} orientation={options.orientation}>
      <Tabs.List variant={options.variant}>
        {TABS_SECTIONS.map((section) => (
          <Tabs.Trigger key={section} value={section} disabled={section === options.disabled}>
            {section}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {TABS_SECTIONS.map((section) => (
        <Tabs.Content key={section} value={section}>
          {`${section} panel`}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

/**
 * Renders React Fuse's Tabs, as `mountTabs` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTabsOracle = (options: TabsFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TabsOracle {...options} />, theme);
