import { ruleTester } from "../rule-tester.ts";
import { noConsumerLayerBehavior } from "./no-consumer-layer-behavior.ts";

// Each case is the shape of a call site in packages/fuse-effect at 9827f289f, trimmed to what the
// resolver reads; the comment names the site.

const consumer = (method: string) => ({ messageId: "consumer", data: { method } });

const HTML = "import * as Html from 'effect/ui/html/Html';";

ruleTester.run("no-consumer-layer-behavior", noConsumerLayerBehavior, {
  valid: [
    {
      // internal/table-root.ts:198: a viewport Fuse made, around the consumer's table.
      code: `
        const TableRoot = (h, element) =>
          styled(element, "table", { "data-slot": "table" }).forward((node) =>
            h.div.attr("data-slot", "table-viewport").onMount(WatchScrollStop()).children(node)
          );`,
    },
    {
      // internal/filter-menu.ts:386: a kit part applied to a builder Fuse made.
      code: "const list = (h, menu) => menu.list(h.div).onMount(OwnRows());",
    },
    {
      // internal/filter-bar.ts:500-517: a kit part's `element` option holds a builder Fuse made.
      code: `
        const drawChip = (h, toolbar, open, chip) => {
          const group = toolbar.group({
            element: h.div.attrs({ "data-slot": "data-table-filter-chip" }).class(slots.chip()),
            value: chipGroup(chip.id),
          });
          const revealed = open ? group.onMount(RevealEdited({ request: open.reveal })) : group;
          return revealed;
        };`,
    },
    {
      // selection-item.ts:198-202: Item.Media decorates a builder Fuse made.
      code: `
        const Shell = (h, options) => {
          const slot = Item.Media(h.div.class(controlSlotClass), { variant: "icon" }).attr(
            "data-slot",
            "selection-item-control"
          );
          return (options.end ? slot.onMount(LabelControl()) : slot).children(options.control);
        };`,
    },
    {
      // internal/element-mount.ts:53: the mount lands in the part's own layer.
      code: `${HTML}
        const mountPart = (name, mount) =>
          Html.component({ name }).make({
            parts: (p) => ({ root: p.part((b) => b.onMount(mount())) }),
          });`,
    },
    {
      // internal/sidebar-state.ts:186: a part declared for one tag takes its decoration second.
      code: `${HTML}
        const Owner = Html.component({ name: "Owner" }).make({
          parts: (p) => ({ trigger: p.part("button", (b) => b.on("click", Pressed())) }),
        });`,
    },
    {
      // internal/numeric-filter.ts:47: the same, with a fluent chain on the part's builder, through
      // a renamed import and a component held in a const.
      code: `
        import { component } from "effect/ui/html/Html";
        const Base = component({ name: "Filter" });
        const Filter = Base.make({
          parts: (p) => {
            const input = p.part((b) => b.attr("inputmode", "numeric").onMount(Insert()));
            return { input };
          },
        });`,
    },
    {
      // A named decoration passed to a component's part.
      code: `${HTML}
        const decorate = (b) => b.onMount(Watch()).on("click", Pressed());
        function guard(b) { return b.onMount(Guard()); }
        const Owner = Html.component({ name: "Owner" }).make({
          parts: (p) => ({ root: p.part("div", decorate), button: p.part("button", guard) }),
        });`,
    },
    {
      // A `parts` function the component takes by name.
      code: `${HTML}
        const parts = (p) => ({ root: p.part("div", (b) => b.onMount(Watch())) });
        const Owner = Html.component({ name: "Owner" }).make({ parts });`,
    },
    {
      // A component reached through the `effect/ui/html` barrel.
      code: `
        import { Html as H } from "effect/ui/html";
        const Owner = H.component({ name: "Owner" }).make({
          parts: (p) => ({ root: p.part((b) => b.onMount(Watch())) }),
        });`,
    },
    {
      // An event emitter's `on`: a parameter with no sign of a builder.
      code: "const listen = (bus) => bus.on('data', onData);",
    },
    {
      code: "import type { EventEmitter } from 'node:events'; const listen = (emitter: EventEmitter) => emitter.on('data', onData);",
    },
    {
      code: "const listen = ({ bus }) => bus.on('data', onData);",
    },
    {
      // A typed parameter of another type takes no builder's `onMount` either.
      code: "type Watcher = { readonly onMount: (run: () => void) => void }; const watch = (w: Watcher) => w.onMount(run);",
    },
    {
      // A key destructured from options under the name `element`, from another property.
      code: "const draw = (options) => { const { trigger: element } = options; return element.on('open', opened); };",
    },
    {
      // A helper reached through a context object.
      code: "const row = (ctx) => ctx.h.button.on('click', Pressed());",
    },
    {
      // internal/filter-bar.ts:60: a forward hook on a builder Fuse made.
      code: "const trigger = (h) => h.button.forward((node) => node.on('click', Pressed()));",
    },
    {
      // A value the file alone cannot place: `on` is a common method name.
      code: "import { bus } from './bus'; const listen = () => bus.on('change', listener);",
    },
    {
      // A `let` binding may be reassigned, so the resolver does not follow it.
      code: "const draw = (h, element) => { let target = h.div; target.onMount(Watch()); };",
    },
    {
      // A local function's result is no builder, whatever it takes.
      code: "const rowOf = (element) => rows.get(element); const watch = (options) => rowOf(options.element).on('change', Changed());",
    },
    {
      // The bridge's decorative builders are fresh builders Fuse made from a tag name.
      code: `
        import { decorativeElement } from "./internal/styled";
        const icon = (tag) => decorativeElement(tag).on("click", handler);`,
    },
    {
      code: `
        import { decorativeVoidElement } from "./internal/styled";
        const rule = (tag) => decorativeVoidElement(tag).onMount(Mount());`,
    },
    {
      code: `
        import { decorativeElement } from "./internal/styled";
        const caret = () => decorativeElement("span").forward((node) => node.onMount(Mount()));`,
    },
  ],
  invalid: [
    {
      // confirm-button.ts:142-179: Button's result, from the consumer's options, in a forward hook.
      code: `
        const ConfirmButton = (h, options) => {
          const { onDisarm, ...button } = options;
          return Button(h, { ...button, onPress: onConfirm }).forward((node) => {
            const drawn = node.attrs({ "data-armed": "true" }).children(label);
            const keyed = drawn.onMount(GuardRepeatedEnter()).on("keydown", ({ key }) => onDisarm);
            return keyed.on("blur", onDisarm);
          });
        };`,
      errors: [consumer("onMount"), consumer("on"), consumer("on")],
    },
    {
      // input-group.ts:218-221: the consumer's addon, styled, then mounted.
      code: `
        import { styled } from "./internal/styled";
        const Addon = (element, options = {}) =>
          styled(element, inputGroupAddonVariants({ align }), { "data-slot": "input-group-addon" }).onMount(
            FocusControlFromAddon()
          );`,
      errors: [consumer("onMount")],
    },
    {
      // Any decoration from the builder bridge, `withDefaults` included, returns the consumer's builder.
      code: `
        import { withDefaults } from "./internal/styled";
        const Addon = (element) => withDefaults(element, { role: "group" }).onMount(FocusControlFromAddon());`,
      errors: [consumer("onMount")],
    },
    {
      code: `
        import { withDefaults } from "./internal/styled";
        const Addon = (element) => withDefaults(element, { role: "group" }).on("click", FocusControl());`,
      errors: [consumer("on")],
    },
    {
      // input-group.ts:318-333: a local decoration of `element ?? h.textarea`, then a forward hook.
      code: `
        const Textarea = (h, options) => {
          const { element, props, onUpdate } = options;
          const base = element ?? h.textarea;
          return controlled(base, textareaClass).forward((node) => {
            const textarea = node.value(props.value).disabled(false);
            return onUpdate ? textarea.on("input", ({ value }) => onUpdate({ value })) : textarea;
          });
        };`,
      errors: [consumer("on")],
    },
    {
      // selection-item.ts:215-230: the consumer's root through a `const`, styled, then mounted.
      code: `
        import { styled } from "./internal/styled";
        const Shell = (h, options) => {
          const root = styled(options.element ?? h.div, shellClass, attributes);
          return (selectable ? root.onMount(RouteSubSectionClicks()) : root).children(label);
        };`,
      errors: [consumer("onMount")],
    },
    {
      // The pair of selection-item.ts:198: Item.Media on the consumer's builder.
      code: "const Control = (element) => Item.Media(element, { variant: 'icon' }).onMount(LabelControl());",
      errors: [consumer("onMount")],
    },
    {
      // search-field.ts:299-308: a kit part on `element ?? h.input`, a fluent chain, then mounted.
      code: `
        const SearchField = (h, { element, props }) =>
          Frame(h, {
            view: (frame) =>
              InputGroup.Input(h, {
                element: frame
                  .control(element ?? h.input)
                  .attrs({ type: "search" })
                  .class("[&::-webkit-search-cancel-button]:hidden")
                  .onMount(keys),
              }),
          });`,
      errors: [consumer("onMount")],
    },
    {
      // internal/numeric-filter.ts:63: a fluent chain on the consumer's input.
      code: `
        const numericInput = (element, onUpdate) => ({
          element: element.attr("inputmode", element.elementAttrs.inputmode ?? "numeric").onMount(InsertDigitsOnly()),
        });`,
      errors: [consumer("onMount")],
    },
    {
      // textarea.ts:89-107: a forward hook on the consumer's styled textarea.
      code: `
        const Textarea = (h, options) => {
          const { element, props, onUpdate } = options;
          const base = element ?? h.textarea;
          return styled(base.attrs({ "data-slot": "textarea" }), textareaVariants({ size })).forward((node) => {
            const textarea = node.value(props.value).attrs({ "aria-disabled": undefined });
            return textarea.on("input", ({ value }) => onUpdate({ value }));
          });
        };`,
      errors: [consumer("on")],
    },
    {
      // pagination.ts:187-206: a kit part's `element` option holds the consumer's link.
      code: `
        const pageLink = (kit, element, page) =>
          styled(kit.link({ element: element.attrs({ "data-slot": "pagination-link" }), active }), link()).forward(
            (node) => {
              const marked = node.attr("data-skeleton-part", "pagination-link");
              return marked.on("click", () => onPageChange({ page }), { preventDefault: true });
            }
          );`,
      errors: [consumer("on")],
    },
    {
      // An `element` option read off the options object.
      code: "const Part = (h, options) => (options.element ?? h.div).on('click', Pressed());",
      errors: [consumer("on")],
    },
    {
      // A destructured `element` parameter.
      code: "const tab = ({ element, value }) => element.onMount(Watch(value));",
      errors: [consumer("onMount")],
    },
    {
      // A destructured `element`, renamed, from a const and from a parameter.
      code: `
        const draw = (options) => {
          const { element: control } = options;
          return control.onMount(Watch()).on("click", Pressed());
        };
        const tab = ({ element: target = fallback }) => target.on("click", Pressed());`,
      errors: [consumer("onMount"), consumer("on"), consumer("on")],
    },
    {
      // A `part` method of anything but a component's `p` gives no layer of its own.
      code: "const draw = (thing) => thing.part('div', (el) => el.onMount(Watch()));",
      errors: [consumer("onMount")],
    },
    {
      // A `parts` function no `Html.component` takes, or one of another module's `component`.
      code: `
        import { component } from "./not-effect";
        const parts = (p) => ({ root: p.part("div", (b) => b.onMount(Watch())) });
        const Owner = component({ name: "Owner" }).make({ parts });`,
      errors: [consumer("onMount")],
    },
    {
      // A parameter typed as a builder, through a renamed import or a type parameter's constraint.
      code: `
        import type { TagBuilder as Tag } from "./internal/styled";
        import type * as V from "effect/ui/View";
        const press = (element: Tag<never, never, "button">) => element.on("click", Pressed());
        const watch = <B extends V.PartTarget<"div">>(element: B) => element.on("scroll", Scrolled());`,
      errors: [consumer("on"), consumer("on")],
    },
    {
      // A parameter typed with a kit element type, such as the consumer's input in search-field.ts.
      code: `
        import type { InputElement } from "effect/ui/kit";
        import type * as UI from "effect/ui";
        const edit = <Msg, R>(element: InputElement<Msg, R>) => element.on("input", Typed());
        const watch = (element: UI.View.ElementBuilder<never>) => element.onMount(Watch());`,
      errors: [consumer("on"), consumer("onMount")],
    },
    {
      // A parameter typed as one of the view helper's builders.
      code: `
        import type * as Html from "effect/ui/html/Html";
        function press<Msg>(button: Html.H<Msg>["button"]) { return button.on("click", Pressed()).onMount(Watch()); }`,
      errors: [consumer("on"), consumer("onMount")],
    },
    {
      // A builder-only method or a bridge helper shows the parameter is a builder.
      code: `
        import { styled } from "./internal/styled";
        const press = (target) => target.attrs({ role: "button" }).on("click", Pressed());
        const styledPress = (target) => styled(target, "x").on("click", Pressed());`,
      errors: [consumer("on"), consumer("on")],
    },
  ],
});
