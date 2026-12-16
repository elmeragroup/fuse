import * as Schema from "effect/Schema";

import { makePage, makeQuery } from "@elmeragroup/fuse-effect/data-table-contract";

const Order = Schema.Struct({ id: Schema.String, amount: Schema.FiniteFromString });
const fields = { large: { kind: "boolean", toggle: true } } as const;

/** The request schema shared by the orders page and its server. */
export const Query = makeQuery({ fields, sortIds: ["amount"], maxPageSize: 20 });

/** The response schema with a different row type on the wire. */
export const Page = makePage({ fields, row: Order });
