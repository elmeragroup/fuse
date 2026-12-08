// The DataTableFilter rows: the docs demos as fuse-effect's test fixture draws them, on the modules
// the package's public subpaths export. Parity, looks and the gallery mount them from here.
import { Calendar } from "@elmeragroup/fuse-effect/calendar";
import * as DataTableFilter from "@elmeragroup/fuse-effect/data-table-filter";
import {
  CalendarBlank,
  Circle,
  CurrencyCircleDollar,
  ListChecks,
  Money,
  Package,
  Receipt,
  User,
} from "@elmeragroup/fuse-effect/icons";
import { RangeCalendar } from "@elmeragroup/fuse-effect/range-calendar";

import { filterDemos } from "../../../../../packages/fuse-effect/test/data-table-filter-fixture";
import type { Demo } from "../../../../../packages/fuse-effect/test/data-table-filter-fixture";

export type { Demo };

const { mountFilterDemo } = filterDemos({
  DataTableFilter,
  Calendar,
  RangeCalendar,
  icons: { CalendarBlank, Circle, CurrencyCircleDollar, ListChecks, Money, Package, Receipt, User },
});

/**
 * Mounts one DataTableFilter demo.
 *
 * @param demo - The demo.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDataTableFilter = (demo: Demo, parent?: Element) => mountFilterDemo(demo, parent);
