import { ruleTester } from "../rule-tester.ts";
import { noEffectUnforwardedFailure } from "./no-effect-unforwarded-failure.ts";

const field = "import { Field as KitField } from 'effect/ui/kit';";
const popover = "import { Popover as KitPopover } from 'effect/ui/kit';";
const layer = "import { Positioner } from './internal/positioner';";
const owner = "import { failureBoundary } from './internal/failure-boundary';";
const unforwarded = [{ messageId: "unforwarded" }];
const inline = [{ messageId: "inline" }];
const unreadable = [{ messageId: "unreadable" }];

ruleTester.run("no-effect-unforwarded-failure", noEffectUnforwardedFailure, {
  valid: [
    // A spread of the owner's function, called with the binding the kit call spreads.
    `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) });`,
    // The same through declared bindings, with type arguments, and with entries before the spread,
    // which it overrides, and entries after it that set neither key.
    `${field} ${layer} ${owner} const Field = (h, options) => { const { view, ...kit } = options;
    return KitField(h, { ...kit, props, view: field => Positioner(h, { ...rest, onFailure: undefined, ...failureBoundary<Msg, RF>(kit), props, view: () => view(field) }) }); };`,
    // A kit call that spreads a local object keeps that binding as its source.
    `${field} ${layer} ${owner} const base = { fallback, onFailure };
    KitField(h, { ...base, view: field => Positioner(h, { ...failureBoundary(base), view: () => view(field) }) });`,
    // A helper that takes the layers' options, as `withListOwners` does.
    `import { Combobox as KitCombobox } from 'effect/ui/kit'; import { withListOwners } from './internal/combobox-field-box'; ${owner}
    KitCombobox(h, { ...kit, props, view: combobox => withListOwners(h, { ...failureBoundary(kit), view: owners => view(owners) }) });`,
    // A nested kit call that spreads the kit options, or forwards them.
    `${field} ${popover} KitField(h, { ...kit, view: field => KitPopover(h, { ...kit, view: () => view(field) }) });`,
    `${field} ${popover} ${layer} ${owner} KitField(h, { ...kit, view: field => KitPopover(h, { props, ...failureBoundary(kit),
      view: () => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) }) });`,
    // An Accordion item: a nested kit call that spreads its own options, and the layer in its view
    // that forwards them.
    `import { Accordion as KitAccordion, AccordionItem } from 'effect/ui/kit'; import { FoundPanel } from './internal/found-panel'; ${owner}
    KitAccordion(h, { ...kit, view: parts => view({ ...parts, item: (itemH, { view: itemView, ...itemKit }) =>
      AccordionItem(itemH, { ...itemKit, view: item => FoundPanel(itemH, { ...failureBoundary(itemKit), view: found => itemView(found) }) }) }) });`,
    // A kit call with no spread and no pair has nothing to forward, as DateRangePicker's FieldFrame.
    `import { FieldFrame } from './internal/field-frame'; ${layer} import { rangeCalendarView } from './internal/range-calendar-grid';
    FieldFrame(h, { heading: "label", options: { label }, locale, state, view: frame => frame.draw(Positioner(h, {
      view: adapter => rangeCalendarView(h, { fallback: undefined, onFailure: undefined, calendar, context, view: calendarView }) })) });`,
    // Kit options passed whole as a parameter, and a consumer's view passed through, as a parameter
    // beside the spread binding or a key destructured with it, have no view to check.
    `import { Input as KitInput } from 'effect/ui/kit'; const filterable = (h, kit) => KitInput(h, kit);`,
    `${field} const Field = (h, kit, view) => KitField(h, { ...kit, view });`,
    `${field} const Field = (h, options) => { const { view, ...kit } = options; return KitField(h, { ...kit, view }); };`,
    // A call outside the kit view, and calls in it whose options name no view.
    `${field} ${layer} Positioner(h, { view: () => KitField(h, { ...kit, view: field => draw(h, field) }) });`,
    `${field} ${layer} KitField(h, { ...kit, view: field => frame.draw(Positioner(h, options)) });`,
    // A kit utility is not a component, by the kit's naming, whatever its arguments.
    `import { ListNavigation } from 'effect/ui/kit'; ListNavigation.arrowKeys("vertical", false);`,
    `import * as ListNavigation from 'effect/ui/kit/ListNavigation'; const rtl = flag; ListNavigation.arrowKeys(orientation, rtl);`,
    // A member of a Schema factory's result is not a component.
    `import { makeAutocompleteFilter } from 'effect/ui/kit/Autocomplete'; const matcher = makeAutocompleteFilter(options);
    matcher.contains(item.label, props.value);`,
    // Kit options passed whole as a key or rest element of a parameter's pattern have no view to check.
    `import { Input as KitInput } from 'effect/ui/kit';
    const filterable = (h, { filter, ...kit }) => filter === undefined ? KitInput(h, kit) : filtered(h, filter, kit);`,
    // A rest element is judged by its pattern alone, whatever its initializer holds.
    `${field} ${layer} ${owner} const Field = (h, options) => { const { view, ...kit } = { ...options, view: options.view ?? defaultView };
    return KitField(h, { ...kit, view: (field) => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) }); };`,
  ],
  invalid: [
    // A layer drawn with no forward.
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: field => Positioner(h, { view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // A partial argument, which drops `onFailure`, and an empty one.
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary({ fallback: kit.fallback }), view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary({}), view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // An argument that is not the binding the kit call spreads: another name, the same name bound
    // again inside the view, and a binding of the call.
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(other), view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} ${owner} const draw = (h, kit) => KitField(h, { ...kit, view: field => { const kit = other;
        return Positioner(h, { ...failureBoundary(kit), view: () => view(field) }); } });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} ${owner} const boundary = failureBoundary(kit);
      KitField(h, { ...kit, view: field => Positioner(h, { ...boundary, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // A `failureBoundary` from another module.
    {
      code: `${field} ${layer} import { failureBoundary } from './internal/boundary';
      KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // An override after the spread: by name, through a spread, and through a computed key.
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), onFailure: undefined, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), ...rest, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), [key]: undefined, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // A `view` written before the spreads, with an empty argument and with no boundary.
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => Positioner(h, { view: () => view(field), ...failureBoundary({}) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: field => Positioner(h, { view: () => view(field), ...rest }) });`,
      errors: unforwarded,
    },
    // A hand-written pair on a layer.
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: field => Positioner(h, { fallback: kit.fallback, onFailure: kit.onFailure, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    // A layer in a function a local constant declared outside the kit view holds, as a layer's `view`.
    {
      code: `${field} ${layer} ${owner} import { StillPointerGuard } from './internal/still-pointer-guard';
      const draw = () => StillPointerGuard(h, { view: () => view(field) });
      KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: draw }) });`,
      errors: unforwarded,
    },
    // Every layer in a stack, at any depth, and inside a nested function.
    {
      code: `${field} ${layer} ${owner} import { StillPointerGuard } from './internal/still-pointer-guard';
      KitField(h, { ...kit, view(field) { const draw = () => StillPointerGuard(h, { view: () => view(field) });
        return Positioner(h, { ...failureBoundary(kit), view: draw }); } });`,
      errors: unforwarded,
    },
    // Helpers that take a view: `menuFrame`, and a `withListOwners`-shaped call.
    {
      code: `import { Menu as KitMenu } from 'effect/ui/kit'; import { menuFrame } from './internal/kit-overlay-frame';
      KitMenu(h, { ...kit, view: menu => menuFrame(h, { menu, view: frame => view(frame) }) });`,
      errors: unforwarded,
    },
    {
      code: `import { Combobox as KitCombobox } from 'effect/ui/kit'; import { withListOwners } from './internal/combobox-field-box';
      KitCombobox(h, { ...kit, props, view: combobox => withListOwners(h, { view: owners => view(owners) }) });`,
      errors: unforwarded,
    },
    // A component from a kit module's own path, and a parameter typed by a namespace's member, as a
    // component and as a factory's.
    {
      code: `import { Field as KitField } from 'effect/ui/kit/Field'; ${layer}
      KitField(h, { ...kit, view: field => Positioner(h, { view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `import type * as Kit from 'effect/ui/kit'; ${layer}
      const framed = (h, KitField: typeof Kit.Field, kit) => KitField(h, { ...kit, view: field => Positioner(h, { view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `import * as Kit from 'effect/ui/kit'; ${layer}
      const framed = <V extends string>(h, KitRadioGroup: ReturnType<typeof Kit.makeRadioGroup<V>>, kit) =>
        KitRadioGroup(h, { ...kit, view: group => Positioner(h, { view: () => view(group) }) });`,
      errors: unforwarded,
    },
    // A Schema factory's component, by a call and by a binding.
    {
      code: `import { makeSelect } from 'effect/ui/kit'; ${layer} makeSelect(options)(h, { ...kit, view: select => Positioner(h, { view: () => view(select) }) });`,
      errors: unforwarded,
    },
    {
      code: `import * as Kit from 'effect/ui/kit'; ${layer} const KitSelect = Kit.makeSelect(options);
      KitSelect(h, { ...kit, view: select => Positioner(h, { view: () => view(select) }) });`,
      errors: unforwarded,
    },
    // A parameter typed as a factory's component, through a local alias.
    {
      code: `import { makeRadioGroup } from 'effect/ui/kit'; ${layer}
      type KitRadioGroupOf<V extends string> = ReturnType<typeof makeRadioGroup<V>>;
      const framed = <V extends string>(h, KitRadioGroup: KitRadioGroupOf<V>, kit) =>
        KitRadioGroup(h, { ...kit, view: group => Positioner(h, { view: () => view(group) }) });`,
      errors: unforwarded,
    },
    // Fuse's facades: FieldFrame, datePickerCore and InlineNavigation.
    {
      code: `import { FieldFrame } from './internal/field-frame'; ${layer}
      FieldFrame(h, { ...kit, view: frame => Positioner(h, { view: () => view(frame) }) });`,
      errors: unforwarded,
    },
    {
      code: `import { datePickerCore } from './internal/date-picker-core'; ${layer}
      datePickerCore(h, { ...kit, view: picker => Positioner(h, { view: () => view(picker) }) });`,
      errors: unforwarded,
    },
    {
      code: `import { InlineNavigation } from './internal/inline-navigation'; ${layer}
      InlineNavigation(h, { ...headless, view: inline => Positioner(h, { view: () => view(inline) }) });`,
      errors: unforwarded,
    },
    // Nested kit calls: an empty forward, an override after the spread, and no spread at all. A
    // nested call with no spread carries no pair, so the layer in its view is its own and only the
    // nested call is reported.
    {
      code: `${field} ${popover} ${owner} KitField(h, { ...kit, view: field => KitPopover(h, { ...failureBoundary({}), view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${popover} KitField(h, { ...kit, view: field => KitPopover(h, { ...kit, onFailure: undefined, view: () => view(field) }) });`,
      errors: unforwarded,
    },
    {
      code: `${field} ${popover} ${layer} KitField(h, { ...kit, view: field => KitPopover(h, { props, view: () => Positioner(h, { view: () => view(field) }) }) });`,
      errors: unforwarded,
    },
    // Layer options in a local constant, forwarding or not, mutated, spread into the call, or in a
    // literal spread into the call.
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: field => { const options = { view: () => view(field) }; return Positioner(h, options); } });`,
      errors: inline,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => { const options = { ...failureBoundary(kit), view: () => view(field) }; return Positioner(h, options); } });`,
      errors: inline,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => { const options = { ...failureBoundary(kit), view: () => view(field) };
        options.onFailure = undefined; return Positioner(h, options); } });`,
      errors: inline,
    },
    {
      code: `${field} ${layer} ${owner} KitField(h, { ...kit, view: field => { const options = { view: () => view(field) };
        return Positioner(h, { ...options }); } });`,
      errors: inline,
    },
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: field => Positioner(h, { ...{ view: () => view(field) } }) });`,
      errors: inline,
    },
    // A nested kit call's options in a local constant.
    {
      code: `${field} ${popover} ${layer} ${owner} KitField(h, { ...kit, view: () => { const options = { ...rest, fallback, onFailure, view: () => Positioner(h, { ...failureBoundary(options), view }) };
        return KitPopover(h, options); } });`,
      errors: inline,
    },
    // Kit options the rule cannot read, whether or not it sees a layer: in a local constant, in a
    // conditional, in a reassigned parameter, a spread binding that holds a `view` or is reassigned,
    // a key taken out of the spread and set again, a `view` written before the spread, a pair by
    // name, and two spreads.
    {
      code: `${field} ${layer} ${owner} const options = { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) };
      KitField(h, options);`,
      errors: unreadable,
    },
    {
      code: `${field} KitField(h, flag ? { ...kit, view: field => view(field) } : { ...kit, view });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const draw = (h, kit) => { kit = { ...kit, view: field => Positioner(h, { view: () => view(field) }) };
        return KitField(h, kit); };`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const extra = { ...kit, view: field => Positioner(h, { view: () => view(field) }) }; KitField(h, { ...extra });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} ${owner} let kit = options; kit = other;
      KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} ${owner} const Field = (h, options) => { const { onFailure, view, ...kit } = options;
        return KitField(h, { onFailure, ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) }); };`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} KitField(h, { view: field => Positioner(h, { view: () => view(field) }), ...kit });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} KitField(h, { fallback, onFailure, view: field => Positioner(h, { fallback, onFailure, view: () => view(field) }) });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const extra = { view: field => Positioner(h, { view: () => view(field) }) }; KitField(h, { ...kit, ...extra });`,
      errors: unreadable,
    },
    // Kit options passed whole as the rest of a parameter's pattern that takes out `onFailure`, or
    // destructured from a parameter's default.
    {
      code: `${field} const Field = (h, { onFailure, ...kit }) => KitField(h, kit);`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const Field = (h, options, { kit } = { kit: { ...options, view: f => Positioner(h, { view: () => options.view(f) }) } }) =>
        KitField(h, kit);`,
      errors: unreadable,
    },
    // A spread binding bound to a literal that names a `view` through a literal it spreads.
    {
      code: `${field} ${layer} const Field = (h, options) => {
        const kit = { ...options, ...{ view: field => Positioner(h, { view: () => view(field) }) } };
        return KitField(h, { ...kit }); };`,
      errors: unreadable,
    },
    // A spread binding that is the rest element of a pattern that takes out `onFailure`.
    {
      code: `${field} ${layer} ${owner} const Field = (h, options) => { const { onFailure, view, ...kit } = options;
        return KitField(h, { ...kit, view: field => Positioner(h, { ...failureBoundary(kit), view: () => view(field) }) }); };`,
      errors: unreadable,
    },
    // Kit options or a spread binding that code writes into: a key cleared in the view before the
    // forward, a `view` set on a local copy, and a `view` set on a parameter.
    {
      code: `${field} ${layer} ${owner} const Field = (h, options) => { const { view, ...kit } = options;
        return KitField(h, { ...kit, view: field => { kit.onFailure = undefined;
          return Positioner(h, { ...failureBoundary(kit), view: () => view(field) }); } }); };`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const Field = (h, options) => { const kit = { ...options };
        kit.view = field => Positioner(h, { view: () => options.view(field) }); return KitField(h, { ...kit }); };`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const Field = (h, kit) => { delete kit.onFailure;
        kit.view = field => Positioner(h, { view: () => view(field) }); return KitField(h, kit); };`,
      errors: unreadable,
    },
    // A kit `view` the rule cannot read: a conditional, a member read, a call, a binding code
    // assigns again, and a key or a parameter with a default.
    {
      code: `${field} ${layer} const draw = field => Positioner(h, { view: () => view(field) });
      const Field = (h, kit, view) => KitField(h, { ...kit, view: flag ? draw : view });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const callbacks = { draw: field => Positioner(h, { view: () => view(field) }) };
      KitField(h, { ...kit, view: callbacks.draw });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} KitField(h, { ...kit, view: wrap(field => Positioner(h, { view: () => view(field) })) });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} let draw = view; draw = field => Positioner(h, { view: () => view(field) });
      KitField(h, { ...kit, view: draw });`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const Field = (h, options) => {
        const { body, view = (field) => Positioner(h, { view: () => body(field) }), ...kit } = options;
        return KitField(h, { ...kit, view }); };`,
      errors: unreadable,
    },
    {
      code: `${field} ${layer} const Field = (h, kit, view = (field) => Positioner(h, { view: () => body(field) })) =>
        KitField(h, { ...kit, view });`,
      errors: unreadable,
    },
  ],
});
