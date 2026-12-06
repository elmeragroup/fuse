// The Skeleton and the SkeletonReveal. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Button } from "@elmeragroup/fuse-effect/button";
import { makeSkeletonReveal, Skeleton, SkeletonReveal } from "@elmeragroup/fuse-effect/skeleton";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SkeletonFixtureProps = Schema.Struct({
  loading: Schema.Boolean,
  /** Whether the reveal is the data form with no data or sample, which draws three lines. */
  fallback: Schema.optional(Schema.Boolean),
});

/** The skeleton fixture's props. */
export type SkeletonFixtureOptions = typeof SkeletonFixtureProps.Type;

/** The invoice both sides draw. */
export const SKELETON_INVOICE = { title: "Invoice 4711", due: "Due 1 February", pay: "Pay" } as const;

const InvoiceTitle = Schema.Struct({ title: Schema.String });
const InvoiceReveal = makeSkeletonReveal({ data: InvoiceTitle });

/**
 * A Skeleton bar over a reveal of one invoice card, loading or not, labelled "Loading invoice", or
 * over a data reveal with nothing to draw from.
 */
const SkeletonFixture = Html.component({
  name: "SkeletonFixture",
  props: SkeletonFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("flex flex-col gap-4").children(
      Skeleton(h, { element: h.div.class("h-4 w-48") }),
      h.props.fallback === true
        ? InvoiceReveal(h, {
            props: { data: null, reveal: "together" },
            label: "Loading invoice",
            render: (invoice: typeof InvoiceTitle.Type) => h.h3.children(invoice.title),
          })
        : SkeletonReveal(h, {
            props: { loading: h.props.loading, reveal: "together" },
            label: "Loading invoice",
            content: h.div
              .class("flex w-64 flex-col gap-2")
              .children(
                h.h3.class("font-medium").children(SKELETON_INVOICE.title),
                h.p.children(SKELETON_INVOICE.due),
                Button(h).children(SKELETON_INVOICE.pay)
              ),
          })
    ),
});

/**
 * Mounts the Skeleton and the SkeletonReveal.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSkeleton = (options: SkeletonFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SkeletonFixture, options, container, { key }), parent);
