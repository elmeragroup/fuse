// The Sidebar the behavior suite drives: a rail of menu rows beside an inset with the trigger,
// whose open states live in the model, which records every request it hears.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { attributed } from "../src/internal/styled";
import { LocaleProvider } from "../src/locale-provider";
import { Sidebar } from "../src/sidebar";
import type { TooltipParts } from "../src/tooltip";
import { mountEffect } from "./mount";

const Row = Schema.Struct({
  name: Schema.String,
  /** A link row, or a button row whose press the record counts. */
  kind: Schema.Literals(["link", "button"]),
  active: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean),
  /** Whether the row has a `menuAction` named "More {name}". */
  action: Schema.optional(Schema.Boolean),
  /** A `menuBadge` count. */
  badge: Schema.optional(Schema.String),
  /** Whether the row has a collapsed-rail tooltip. */
  tooltip: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(["default", "sm", "lg"])),
});

/** One menu row of the fixture. */
export type SidebarRow = typeof Row.Type;

const SidebarFixtureProps = Schema.Struct({
  bounds: Schema.Literals(["page", "container"]),
  side: Schema.Literals(["left", "right"]),
  variant: Schema.Literals(["sidebar", "floating", "inset"]),
  collapsible: Schema.Literals(["offcanvas", "icon", "none"]),
  open: Schema.Boolean,
  openMobile: Schema.Boolean,
  /** Whether the model stores what the Sidebar asks for, or rejects every request. */
  accept: Schema.Boolean,
  locale: Schema.NullOr(Schema.Literals(["en-US", "nb-NO", "sv-SE", "fi-FI"])),
  /** The locale of a `LocaleProvider` around the Sidebar, or `null` for none. */
  provider: Schema.NullOr(Schema.Literals(["en-US", "nb-NO", "sv-SE", "fi-FI"])),
  /** A toggle label that wins over the locale's, or `null`. */
  toggleLabel: Schema.NullOr(Schema.String),
  rows: Schema.Array(Row),
  /**
   * The row whose tooltip the consumer opens itself, from the first render and on a press of its
   * "Show tooltip" button, or `null` for neither.
   */
  tooltip: Schema.NullOr(Schema.String),
  /** How many menu skeleton rows follow the rows, each with its icon. */
  skeletons: Schema.Finite,
  /** A submenu under the last row, with a sub row named "Archive". */
  submenu: Schema.Boolean,
  /** Whether the trigger's own `h.button` carries `disabled` and `type="submit"`. */
  triggerAttributes: Schema.Boolean,
  /** The trigger's Button props, or `null` for none. */
  triggerProps: Schema.NullOr(
    Schema.Struct({
      disabled: Schema.optional(Schema.Boolean),
      focusableWhenDisabled: Schema.optional(Schema.Boolean),
      type: Schema.optional(Schema.Literals(["button", "submit", "reset"])),
    })
  ),
});

/** The fixture's props. */
export type SidebarFixtureOptions = typeof SidebarFixtureProps.Type;

/** An expanded, uncontrolled-looking page Sidebar on the left with one Orders link. */
export const SIDEBAR_DEFAULTS: SidebarFixtureOptions = {
  bounds: "page",
  side: "left",
  variant: "sidebar",
  collapsible: "offcanvas",
  open: true,
  openMobile: false,
  accept: true,
  locale: "en-US",
  provider: null,
  toggleLabel: null,
  rows: [{ name: "Orders", kind: "link" }],
  tooltip: null,
  skeletons: 0,
  submenu: false,
  triggerAttributes: false,
  triggerProps: null,
};

type Msg = typeof SidebarMessage.Type;

/** A row drawn without a tooltip: its element with nothing added. */
const asIs = <B extends View.PartTarget<"button" | "a">>(element: B): ReturnType<B["attr"]> =>
  attributed(element, {});

const SidebarMessage = UiSchema.TaggedEnum({
  Toggled: { open: Schema.Boolean, reason: Schema.String },
  ToggledMobile: { open: Schema.Boolean, reason: Schema.String },
  ToggledTooltip: { key: Schema.NullOr(Schema.String) },
  Pressed: { name: Schema.String },
});

/** The Sidebar fixture, with an output named Record that lists each request in order. */
const SidebarFixture = Html.component({
  name: "SidebarFixture",
  props: SidebarFixtureProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    openMobile: Schema.Boolean,
    record: Schema.Array(Schema.String),
    tooltip: Schema.NullOr(Schema.String),
  }),
  message: SidebarMessage,
}).make({
  init: ({ props }) => ({
    open: props.open,
    openMobile: props.openMobile,
    record: [],
    tooltip: props.tooltip,
  }),
  update: {
    Toggled: ($, { open, reason }) =>
      $.evolve({
        open: (current) => ($.props.accept ? open : current),
        record: (all) => [...all, `desktop ${String(open)} ${reason}`],
      }),
    ToggledMobile: ($, { open, reason }) =>
      $.evolve({
        openMobile: (current) => ($.props.accept ? open : current),
        record: (all) => [...all, `mobile ${String(open)} ${reason}`],
      }),
    ToggledTooltip: ($, { key }) => $.evolve({ tooltip: key }),
    Pressed: ($, { name }) => $.evolve({ record: (all) => [...all, `pressed ${name}`] }),
  },
  view: (h, model) => {
    const props = h.props;
    const drawn = Sidebar(h, {
      props: { open: model.open, openMobile: model.openMobile, tooltip: model.tooltip, bounds: props.bounds },
      onEmit: {
        Toggled: ({ open, reason }) => SidebarMessage.Toggled({ open, reason }),
        ToggledMobile: ({ open, reason }) => SidebarMessage.ToggledMobile({ open, reason }),
        ToggledTooltip: ({ key }) => SidebarMessage.ToggledTooltip({ key }),
      },
      locale: props.locale ?? undefined,
      labels: props.toggleLabel === null ? undefined : { toggle: props.toggleLabel },
      view: (sidebar) => {
        const row = (spec: SidebarRow, index: number) => {
          const ends = [
            spec.action === true
              ? sidebar
                  .menuAction(h.button.attrs({ type: "button", "aria-label": `More ${spec.name}` }))
                  .children("…")
              : null,
            spec.badge === undefined ? null : sidebar.menuBadge(h.div).children(spec.badge),
            props.submenu && index === props.rows.length - 1
              ? sidebar
                  .menuSub(h.ul)
                  .children(
                    sidebar
                      .menuSubItem(h.li)
                      .children(
                        sidebar.menuSubButton(h.a.attr("href", "#archive")).children(h.span("Archive"))
                      )
                  )
              : null,
          ];
          const disabled = spec.disabled === true ? "true" : undefined;
          const rowOptions = { active: spec.active, size: spec.size };
          // The row's link or button, made a tooltip trigger first when the row has a tooltip.
          const draw = (trigger: TooltipParts<Msg>["trigger"]) =>
            spec.kind === "link"
              ? sidebar
                  .menuButton(
                    trigger(h.a.attrs({ href: `#${spec.name.toLowerCase()}`, "aria-disabled": disabled })),
                    rowOptions
                  )
                  .children(h.span(spec.name))
              : sidebar
                  .menuButton(
                    trigger(
                      h.button
                        .attrs({ type: "button", "aria-disabled": disabled })
                        .on("click", SidebarMessage.Pressed({ name: spec.name }))
                    ),
                    rowOptions
                  )
                  .children(h.span(spec.name));
          if (spec.tooltip !== true)
            return sidebar.menuItem(h.li.key(spec.name)).children(draw(asIs), ...ends);
          return sidebar.tooltip({ key: spec.name, label: spec.name }, (tip) =>
            sidebar.menuItem(h.li).children(draw(tip.trigger), ...ends, tip.content)
          );
        };
        return sidebar.provider(h.div).children(
          sidebar.root(
            { side: props.side, variant: props.variant, collapsible: props.collapsible },
            sidebar
              .content(h.div)
              .children(
                sidebar
                  .group(h.div)
                  .children(
                    sidebar
                      .menu(h.ul)
                      .children(
                        ...props.rows.map(row),
                        ...Array.from({ length: props.skeletons }, (_, index) =>
                          sidebar
                            .menuItem(h.li.key(`skeleton-${String(index)}`))
                            .children(sidebar.menuSkeleton({ showIcon: true }))
                        )
                      )
                  )
              ),
            sidebar.rail(h.button)
          ),
          sidebar.inset(h.main).children(
            sidebar.trigger({
              element: props.triggerAttributes ? h.button.attrs({ type: "submit", disabled: "" }) : undefined,
              props: props.triggerProps ?? undefined,
            }),
            h.button.attr("type", "button").children("After"),
            props.tooltip === null
              ? null
              : h.button
                  .attr("type", "button")
                  .on("click", SidebarMessage.ToggledTooltip({ key: props.tooltip }))
                  .children("Show tooltip"),
            h.output.attr("aria-label", "Record").children(model.record.join(", "))
          )
        );
      },
    });
    return props.provider === null
      ? drawn
      : LocaleProvider(h, { props: { locale: props.provider }, view: () => drawn });
  },
});

/**
 * Mounts the Sidebar fixture.
 *
 * @param options - Props over `SIDEBAR_DEFAULTS`.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSidebar = (options: Partial<SidebarFixtureOptions> = {}, parent?: ParentNode) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(SidebarFixture, { ...SIDEBAR_DEFAULTS, ...options }, container, { key }),
    parent
  );
