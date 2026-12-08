import { ruleTester } from "../rule-tester.ts";
import { noEffectVnodeWeakChannel } from "./no-effect-vnode-weak-channel.ts";

const allow = [{ untyped: "allow" }];
const report = [{ untyped: "report" }];
const viewKey = (collection: string) => [{ messageId: "viewKey", data: { collection } }];

ruleTester.run("no-effect-vnode-weak-channel", noEffectVnodeWeakChannel, {
  valid: [
    // DOM nodes, events and Fuse's own models key weak collections that stay inside a mount.
    { code: "const roots = new WeakSet<Node>();", options: report },
    { code: "const guarded = new WeakSet<Element>();", options: report },
    { code: "const written = new WeakMap<HTMLElement, Written>();", options: report },
    { code: "const moving = new WeakMap<Event, boolean>();", options: report },
    { code: "const lines = new WeakMap<TourStorage, TourWriteLine>();", options: report },
    { code: "const held = new WeakMap<Pane, unknown>();", options: report },
    // A name with `Forward` in it is no view value.
    {
      code: "type ForwardedPointerEvent = PointerEvent; const seen = new WeakSet<ForwardedPointerEvent>();",
      options: report,
    },
    {
      code: "import type { ForwardRef } from './refs'; const refs = new WeakSet<ForwardRef>();",
      options: report,
    },
    // Another namespace of the `effect/ui` barrel.
    {
      code: "import type * as UI from 'effect/ui'; const logs = new WeakSet<UI.MessageLog.MessageLog>();",
      options: report,
    },
    // A local namespace-like name that is not Effect UI's.
    { code: "type View = { readonly id: string }; const seen = new WeakSet<View>();", options: report },
    // A type of Effect UI that holds no builder, element or node.
    {
      code: "import type { ButtonProps } from 'effect/ui/kit'; const pressed = new WeakSet<ButtonProps>();",
      options: report,
    },
    {
      code: "import type * as Html from 'effect/ui/html/Html'; const clicks = new WeakMap<Html.PointerPayload, number>();",
      options: report,
    },
    // An internal helper whose key type a run decides.
    { code: "const entered = new WeakSet();", options: allow },
    { code: "const seen = new Set<object>();", options: report },
  ],
  invalid: [
    {
      // AttachmentGroup before the pilot: it tagged the roots it drew to find them in its children.
      code: "const roots = new WeakSet<object>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      // DropdownMenu before the sweep: it tagged the forward hook that draws a submenu's caret.
      code: "import type * as View from 'effect/ui/View'; const submenuCarets = new WeakSet<View.Forward>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type * as V from 'effect/ui/View'; const built = new WeakMap<V.Element<never>, string>();",
      options: allow,
      errors: viewKey("WeakMap"),
    },
    {
      code: "import type * as Html from 'effect/ui/html/Html'; const drawn = new WeakSet<Html.Element<never>>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type { Element as HtmlElement } from 'effect/ui/html/Html'; const drawn = new WeakSet<HtmlElement<never>>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type { TagBuilder } from '../internal/styled'; const parts = new WeakMap<TagBuilder<never, never, 'div'>, number>();",
      options: allow,
      errors: viewKey("WeakMap"),
    },
    {
      // A kit element type and a barrel's namespace.
      code: "import type { ButtonElement } from 'effect/ui/kit'; const pressed = new WeakSet<ButtonElement<never>>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type * as UI from 'effect/ui'; const built = new WeakMap<UI.View.ElementBuilder<never>, string>();",
      options: allow,
      errors: viewKey("WeakMap"),
    },
    {
      // A local alias of an Effect UI type.
      code: "import type * as Html from 'effect/ui/html/Html'; type B = Html.Element<never>; const tagged = new WeakMap<B, string>();",
      options: allow,
      errors: viewKey("WeakMap"),
    },
    {
      // A type parameter constrained to a builder.
      code: "import type * as View from 'effect/ui/View'; const tag = <B extends View.PartTarget<'div'>>() => new WeakSet<B>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tagged = new WeakSet<Element | object>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      // A local alias of a key type that holds anything.
      code: "type Key = object; const tagged = new WeakSet<Key>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tagged = new WeakSet<Object>();",
      options: allow,
      errors: viewKey("WeakSet"),
    },
    {
      code: "const roots = new WeakSet();",
      options: report,
      errors: [{ messageId: "untyped", data: { collection: "WeakSet" } }],
    },
    {
      code: "const notes = new WeakMap();",
      options: report,
      errors: [{ messageId: "untyped", data: { collection: "WeakMap" } }],
    },
  ],
});
