import { ruleTester } from "../rule-tester.ts";
import { noEffectVnodeWeakChannel } from "./no-effect-vnode-weak-channel.ts";

const viewKey = (collection: string) => [{ messageId: "viewKey", data: { collection } }];

ruleTester.run("no-effect-vnode-weak-channel", noEffectVnodeWeakChannel, {
  valid: [
    // DOM nodes, events and Fuse's own models key weak collections that stay inside a mount.
    { code: "const roots = new WeakSet<Node>();" },
    { code: "const guarded = new WeakSet<Element>();" },
    { code: "const written = new WeakMap<HTMLElement, Written>();" },
    { code: "const moving = new WeakMap<Event, boolean>();" },
    { code: "const lines = new WeakMap<TourStorage, TourWriteLine>();" },
    { code: "const held = new WeakMap<Pane, unknown>();" },
    // A name with `Forward` in it is no view value.
    {
      code: "type ForwardedPointerEvent = PointerEvent; const seen = new WeakSet<ForwardedPointerEvent>();",
    },
    {
      code: "import type { ForwardRef } from './refs'; const refs = new WeakSet<ForwardRef>();",
    },
    // Another namespace of the `effect/ui` barrel.
    {
      code: "import type * as UI from 'effect/ui'; const logs = new WeakSet<UI.MessageLog.MessageLog>();",
    },
    // A local namespace-like name that is not Effect UI's.
    { code: "type View = { readonly id: string }; const seen = new WeakSet<View>();" },
    // A type of Effect UI that holds no builder, element or node.
    {
      code: "import type { ButtonProps } from 'effect/ui/kit'; const pressed = new WeakSet<ButtonProps>();",
    },
    {
      code: "import type * as Html from 'effect/ui/html/Html'; const clicks = new WeakMap<Html.PointerPayload, number>();",
    },
    // A collection that is not weak.
    { code: "const seen = new Set<object>();" },
    // A local type that shadows the global `WeakKey`.
    { code: "type WeakKey = Element; const seen = new WeakSet<WeakKey>();" },
    // A local type that shadows the global `Object`.
    { code: "type Object = Element; const seen = new WeakSet<Object>();" },
  ],
  invalid: [
    {
      // AttachmentGroup before the pilot: it tagged the roots it drew to find them in its children.
      code: "const roots = new WeakSet<object>();",
      errors: viewKey("WeakSet"),
    },
    {
      // DropdownMenu before the sweep: it tagged the forward hook that draws a submenu's caret.
      code: "import type * as View from 'effect/ui/View'; const submenuCarets = new WeakSet<View.Forward>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type * as V from 'effect/ui/View'; const built = new WeakMap<V.Element<never>, string>();",
      errors: viewKey("WeakMap"),
    },
    {
      code: "import type * as Html from 'effect/ui/html/Html'; const drawn = new WeakSet<Html.Element<never>>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type { Element as HtmlElement } from 'effect/ui/html/Html'; const drawn = new WeakSet<HtmlElement<never>>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type { TagBuilder } from '../internal/styled'; const parts = new WeakMap<TagBuilder<never, never, 'div'>, number>();",
      errors: viewKey("WeakMap"),
    },
    {
      // A kit element type and a barrel's namespace.
      code: "import type { ButtonElement } from 'effect/ui/kit'; const pressed = new WeakSet<ButtonElement<never>>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "import type * as UI from 'effect/ui'; const built = new WeakMap<UI.View.ElementBuilder<never>, string>();",
      errors: viewKey("WeakMap"),
    },
    {
      // A local alias of an Effect UI type.
      code: "import type * as Html from 'effect/ui/html/Html'; type B = Html.Element<never>; const tagged = new WeakMap<B, string>();",
      errors: viewKey("WeakMap"),
    },
    {
      // A type parameter constrained to a builder.
      code: "import type * as View from 'effect/ui/View'; const tag = <B extends View.PartTarget<'div'>>() => new WeakSet<B>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tagged = new WeakSet<Element | object>();",
      errors: viewKey("WeakSet"),
    },
    {
      // A local alias of a key type that holds anything.
      code: "type Key = object; const tagged = new WeakSet<Key>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tagged = new WeakSet<Object>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "type Key = Object; const tagged = new WeakSet<Key>();",
      errors: viewKey("WeakSet"),
    },
    {
      // The global `WeakKey` takes any object, a builder included.
      code: "const roots = new WeakSet<WeakKey>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tag = <K extends object>() => new WeakSet<K>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "const tag = <K extends WeakKey>() => new WeakMap<K, string>();",
      errors: viewKey("WeakMap"),
    },
    {
      code: "const tag = <K extends Object>() => new WeakSet<K>();",
      errors: viewKey("WeakSet"),
    },
    {
      code: "const roots = new WeakSet();",
      errors: [{ messageId: "untyped", data: { collection: "WeakSet" } }],
    },
    {
      code: "const notes = new WeakMap();",
      errors: [{ messageId: "untyped", data: { collection: "WeakMap" } }],
    },
  ],
});
