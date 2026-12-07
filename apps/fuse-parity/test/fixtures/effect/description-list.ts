// The DescriptionList in each layout. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { DescriptionList } from "@elmeragroup/fuse-effect/description-list";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const DescriptionListFixtureProps = Schema.Struct({
  layout: Schema.Literals(["responsive", "inline"]),
  dividers: Schema.Boolean,
});

/** The description list fixture's props. */
export type DescriptionListFixtureOptions = typeof DescriptionListFixtureProps.Type;

/** The rows both sides draw. */
export const DESCRIPTION_LIST_ROWS = [
  ["Name", "Kari Nordmann"],
  ["Meter point", "7070575000"],
  ["Email", "kari.nordmann@example.com"],
] as const;

/** A heading over three rows. */
const DescriptionListFixture = Html.component({
  name: "DescriptionListFixture",
  props: DescriptionListFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    DescriptionList(h, {
      view: (list) =>
        list
          .root(h.div)
          .children(
            list.heading(h.h2).children("Customer"),
            list
              .content(h.dl, { layout: h.props.layout, dividers: h.props.dividers })
              .children(
                DESCRIPTION_LIST_ROWS.map(([term, details]) =>
                  list
                    .item(h.div.key(term))
                    .children(list.term(h.dt).children(term), list.details(h.dd).children(details))
                )
              )
          ),
    }),
});

/**
 * Mounts the DescriptionList.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDescriptionList = (options: DescriptionListFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(DescriptionListFixture, options, container, { key }),
    parent
  );
