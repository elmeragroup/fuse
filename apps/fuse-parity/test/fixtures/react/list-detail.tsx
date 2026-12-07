import { useState } from "react";
import type { ReactElement } from "react";

import { ListDetail } from "@elmeragroup/fuse/list-detail";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { LIST_DETAIL_ORDERS } from "../effect/list-detail";
import type { ListDetailFixtureOptions } from "../effect/list-detail";
import { renderIn } from "../render-in";

// React Fuse drawing the list-detail of `../effect/list-detail.ts`.

function ListDetailOracle({ width, open: initiallyOpen }: ListDetailFixtureOptions): ReactElement {
  const [open, setOpen] = useState(initiallyOpen);
  return withLocale(
    "en-US",
    <div style={{ width, height: 320, display: "flex" }}>
      <ListDetail.Root open={open} onOpenChange={setOpen} className="flex-1">
        <ListDetail.List>
          {LIST_DETAIL_ORDERS.map((order) => (
            <button
              key={order}
              type="button"
              onClick={() => {
                setOpen(true);
              }}>
              {order}
            </button>
          ))}
        </ListDetail.List>
        <ListDetail.Detail aria-label="Order details">
          <ListDetail.Title>Henrik Aasen</ListDetail.Title>
          <p>Contract starts 1 March.</p>
          <ListDetail.Close>Close details</ListDetail.Close>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  );
}

/**
 * Renders React Fuse's ListDetail, as `mountListDetail` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderListDetailOracle = (options: ListDetailFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<ListDetailOracle {...options} />, theme);
