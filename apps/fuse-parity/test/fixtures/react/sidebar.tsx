import { useState } from "react";
import type { ReactElement } from "react";

import { Sidebar } from "@elmeragroup/fuse/sidebar";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { SidebarFixtureOptions } from "../effect/sidebar";
import { renderIn } from "../render-in";

// React Fuse drawing the sidebar of `../effect/sidebar.ts`.

function SidebarOracle(options: SidebarFixtureOptions): ReactElement {
  const [open, setOpen] = useState(options.open);
  return (
    <LocaleProvider locale="en-US">
      <div style={{ height: 480 }}>
        <Sidebar.Provider bounds="container" open={open} onOpenChange={setOpen}>
          <Sidebar.Root variant={options.variant} collapsible="icon">
            <Sidebar.Header>
              <Sidebar.Input type="search" aria-label="Search" />
            </Sidebar.Header>
            <Sidebar.Content>
              <Sidebar.Group>
                <Sidebar.GroupLabel>Workspace</Sidebar.GroupLabel>
                <Sidebar.GroupAction type="button" aria-label="Add project">
                  +
                </Sidebar.GroupAction>
                <Sidebar.GroupContent>
                  <Sidebar.Menu>
                    <Sidebar.MenuItem>
                      <Sidebar.MenuButton type="button" isActive>
                        <span>Inbox</span>
                      </Sidebar.MenuButton>
                      <Sidebar.MenuAction type="button" aria-label="More Inbox">
                        …
                      </Sidebar.MenuAction>
                      <Sidebar.MenuBadge>12</Sidebar.MenuBadge>
                    </Sidebar.MenuItem>
                    <Sidebar.MenuItem>
                      <Sidebar.MenuButton render={<a href="#drafts" />}>
                        <span>Drafts</span>
                      </Sidebar.MenuButton>
                      <Sidebar.MenuSub>
                        <Sidebar.MenuSubItem>
                          <Sidebar.MenuSubButton href="#archive">
                            <span>Archive</span>
                          </Sidebar.MenuSubButton>
                        </Sidebar.MenuSubItem>
                      </Sidebar.MenuSub>
                    </Sidebar.MenuItem>
                    <Sidebar.MenuItem>
                      <Sidebar.MenuSkeleton showIcon />
                    </Sidebar.MenuItem>
                  </Sidebar.Menu>
                </Sidebar.GroupContent>
              </Sidebar.Group>
            </Sidebar.Content>
            <Sidebar.Separator />
            <Sidebar.Footer>
              <Sidebar.Icon>
                <span>E</span>
              </Sidebar.Icon>
            </Sidebar.Footer>
            <Sidebar.Rail />
          </Sidebar.Root>
          <Sidebar.Inset>
            <Sidebar.Trigger />
          </Sidebar.Inset>
        </Sidebar.Provider>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's Sidebar, as `mountSidebar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSidebarOracle = (options: SidebarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SidebarOracle {...options} />, theme);
