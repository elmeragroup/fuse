import { useState } from "react";
import type { ReactElement } from "react";

import { ActionBar } from "@elmeragroup/fuse/action-bar";
import { Button } from "@elmeragroup/fuse/button";
import { Download, Trash } from "@elmeragroup/fuse/icons";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { ActionBarFixtureOptions } from "../effect/action-bar";
import { renderIn } from "../render-in";

// React Fuse drawing the action bar of `../effect/action-bar.ts`, in the Effect fixture's default
// locale.

function ActionBarOracle(options: ActionBarFixtureOptions): ReactElement {
  const [count, setCount] = useState(options.count);
  const [pressed, setPressed] = useState<ReadonlyArray<string>>([]);
  return (
    <LocaleProvider locale="en-US">
      <div>
        <Button onClick={() => setCount((current) => current + 1)}>Select</Button>
        <output aria-label="Pressed">{pressed.join(",")}</output>
        <div className="relative h-80 w-[36rem]">
          <ActionBar.Root count={count}>
            <ActionBar.Count />
            <ActionBar.Clear onClick={() => setCount(0)} />
            <ActionBar.Separator />
            <ActionBar.Button onClick={() => setPressed((all) => [...all, "delete"])}>
              <Trash data-icon="inline-start" />
              <ActionBar.ButtonLabel>Delete</ActionBar.ButtonLabel>
            </ActionBar.Button>
            <ActionBar.Button onClick={() => setPressed((all) => [...all, "export"])}>
              <Download data-icon="inline-start" />
              <ActionBar.ButtonLabel>Export</ActionBar.ButtonLabel>
            </ActionBar.Button>
          </ActionBar.Root>
        </div>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's ActionBar, as `mountActionBar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderActionBarOracle = (options: ActionBarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<ActionBarOracle {...options} />, theme);
