import * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

/*
 * The one bridge between a part's `View.PartTarget` and the `View.ElementBuilder` it is at run
 * time. A kit part types its builder structurally, as `View.PartTarget<Tag>`, so a callable root
 * such as `h.div` keeps its chain type, and returns `ReturnType<B["attr"]>`, the consumer's own
 * builder type. Fuse's decorations keep that contract through the helpers below, and no other
 * module narrows a `PartTarget` with `instanceof View.ElementBuilder` or casts a builder back.
 */

/**
 * The consumer's builder for one HTML tag that takes children, such as `h.button`,
 * `h.button.class("x")` or `field.control(h.button)`: the type a kit part takes for that tag.
 *
 * A builder generic over any element cannot call `forward` directly: `forward` hands its hook
 * `View.WithRequirements<B, never>`, which stays unresolved for a free `B`, so the hook cannot read
 * `node.elementAttrs` or call `node.attr`. Fixing the tag resolves it. A decoration of a free `B`
 * goes through `withForward`, which states what its hook may change.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The tag.
 */
export type TagBuilder<Msg, R, T extends keyof HTMLElementTagNameMap> = Html.Element<
  Msg,
  R,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

/**
 * The consumer's builder for one void HTML tag, such as `h.input`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The tag.
 */
export type VoidTagBuilder<Msg, R, T extends keyof HTMLElementTagNameMap> = Html.VoidElement<
  Msg,
  R,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

/** A builder the kit's keyed parts take: one tag, with `key`. */
export type Keyed<Tag extends string> = View.PartTarget<Tag> & {
  readonly key: (key: string) => View.PartTarget<Tag>;
};

/**
 * A builder as this module edits it, of any element: `Html.Element`, `Html.VoidElement` or a bare
 * `View.ElementBuilder`. The helpers below reach it only through `attr`, `attrs`, `on`, `forward`,
 * `View.withContent` and `View.withFields`, which every builder has and which each return a copy of
 * the same class and tag.
 */
type Builder = View.ElementBuilder<unknown, unknown, BuilderEvents, unknown>;

/** The events an edit handles: Html's, and the middle-click `guardAriaDisabled` cancels. */
type BuilderEvents = Html.Events & { readonly auxclick: Html.PointerPayload };

/** Throws the defect a kit part throws on anything but an element builder, only earlier. */
const notABuilder = (): never => {
  throw new Error("A part takes an element builder, such as h.div");
};

/**
 * Edits the consumer's builder and gives it back typed as its own `attr` returns it, as a kit part
 * does.
 *
 * @param element - The consumer's builder.
 * @param edit - The change, which returns the edited copy.
 * @returns The edited builder.
 */
const edited = <B extends View.PartTarget<string>>(
  element: B,
  edit: (builder: Builder) => Builder
): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder)) return notABuilder();
  // SAFETY: `edit` is one of this module's own edits, which reach the builder only through `attr`,
  // `attrs`, `on`, `forward`, `View.withContent` and `View.withFields`. Each returns a copy of the
  // builder it is called on, with the same class and tag. That copy is the builder's `this`, the type
  // its `attr` returns. `guardAriaDisabled`'s handlers send nothing, and no edit adds a node that
  // sends a message or has requirements, so the messages and requirements in the copy's type stay
  // the consumer's.
  return edit(element) as ReturnType<B["attr"]>;
};

/** Options for `styled`. */
export type StyledOptions = {
  /**
   * The `data-slot` to write only when the consumer's builder has none, read when `styled` is
   * called. A part stacked inside another, such as `Button(h, { element: dialog.trigger(h.button) })`,
   * keeps the inner part's slot. An entry in `attributes` writes its `data-slot` whatever the builder
   * holds.
   */
  readonly defaultSlot?: string | undefined;
};

/**
 * The attributes `styled` writes: `attributes`, after `defaultSlot` when the builder has no
 * `data-slot` of its own.
 */
const withDefaultSlot = (
  current: Readonly<Record<string, string>>,
  attributes: Readonly<Record<string, string>>,
  defaultSlot: string | undefined
): Readonly<Record<string, string>> =>
  defaultSlot === undefined || current["data-slot"] !== undefined
    ? attributes
    : { "data-slot": defaultSlot, ...attributes };

/**
 * Styles the builder a part takes, whatever its tag: a tagged builder such as `h.button`, a void
 * one such as `h.input`, or a tagless one such as `h.el("x-field")`. It writes `attributes`, then
 * registers a `forward` hook that writes `class` as the recipe merged with the element's own class
 * through `cn`, so a consumer class that conflicts with a recipe class wins. The hook reads the
 * class when the element is built, so a class chained after this call is merged too. A hook the
 * consumer registers on the builder before this one runs after it, so a class written there
 * replaces the merge instead of joining it. It keeps the builder's own type, as a kit part does.
 *
 * A `data-slot` in `attributes` replaces the one the builder holds, so the outermost decoration's
 * slot wins. Pass the slot as `options.defaultSlot` instead to keep a slot the builder already has.
 *
 * @param element - The consumer's builder.
 * @param recipe - The recipe's classes.
 * @param attributes - The attributes to write first, such as the `data-slot`.
 * @param options - The default `data-slot`.
 * @returns The builder with the attributes and the hook, typed as its `attr` returns it.
 */
export const styled = <B extends View.PartTarget<string>>(
  element: B,
  recipe: string,
  attributes: Readonly<Record<string, string>> = {},
  options: StyledOptions = {}
): ReturnType<B["attr"]> =>
  edited(element, (builder) =>
    builder
      .attrs(withDefaultSlot(builder.elementAttrs, attributes, options.defaultSlot))
      .forward((node) => node.attr("class", cn(recipe, node.elementAttrs.class)))
  );

/** Attributes to write by name, where an `undefined` value removes the attribute. */
export type WrittenAttributes = Readonly<Record<string, string | undefined>>;

/**
 * Writes `attributes`, such as a part's `data-slot`, on the builder a part takes, whatever its tag,
 * for a part the recipe gives no class. An `undefined` value removes the attribute, such as a
 * `role` a kit part wrote that Fuse's markup does not want. To remove an attribute the part writes,
 * call this on the part's result. It keeps the builder's own type, as `styled` does.
 *
 * @param element - The consumer's builder.
 * @param attributes - The attributes to write or remove.
 * @returns The builder with the attributes, typed as its `attr` returns it.
 */
export const attributed = <B extends View.PartTarget<string>>(
  element: B,
  attributes: WrittenAttributes
): ReturnType<B["attr"]> => edited(element, (builder) => builder.attrs(attributes));

/** What a `withForward` hook reads of the element being built. */
export type ForwardedElement = {
  /** The element's tag. */
  readonly tag: string;
  /** The element's attributes, as the hooks that run before this one left them. */
  readonly elementAttrs: Readonly<Record<string, string>>;
};

/** What a `withFinished` hook reads of the finished element. */
export type FinishedElement = ForwardedElement & {
  /** Whether the finished element holds children, the consumer's or a part's. */
  readonly hasChildren: boolean;
};

/** What a `withForward` or `withFinished` hook changes on the element. */
export type ForwardPatch = {
  /** The attributes to write over the element's own. An `undefined` value removes the attribute. */
  readonly attrs?: WrittenAttributes | undefined;
  /**
   * The nodes to add after the element's children, such as an icon. They send no message and have
   * no requirements. Only a tag that takes children, which a void tag such as `input` does not,
   * takes them.
   */
  readonly append?: ReadonlyArray<View.Input<never, never>> | undefined;
};

/**
 * A message-free builder for one HTML tag, which no view helper gives, for the decorative markup
 * a `withForward` hook appends, such as the wrapper around an indicator. It sends no message and
 * has no requirements, as `ForwardPatch`'s `append` takes.
 *
 * @param tag - The tag.
 * @returns The builder.
 */
export const decorativeElement = <T extends keyof HTMLElementTagNameMap>(
  tag: T
): TagBuilder<never, never, T> =>
  new Html.Element<never, never, Html.EventsOf<T>, HTMLElementTagNameMap[T], T>(tag);

/**
 * A message-free builder for one void HTML tag, such as the hidden `<input>` a `withForward` hook
 * appends for a form. Its own handlers send nothing to the consumer, and it has no requirements, as
 * `ForwardPatch`'s `append` takes. A headless part applied to it, such as a validity check, keeps
 * its own layer, whose messages go to that part's component.
 *
 * @param tag - The tag.
 * @returns The builder.
 */
export const decorativeVoidElement = <T extends keyof HTMLElementTagNameMap>(
  tag: T
): VoidTagBuilder<never, never, T> =>
  new Html.VoidElement<never, never, Html.EventsOf<T>, HTMLElementTagNameMap[T], T>(tag);

/** The tags that take no children, as Effect UI's HTML vocabulary declares them. */
const VOID_TAGS: ReadonlySet<string> = new Set(Html.voidTags);

/** The nodes in `patch.append`, after refusing them for a tag that takes no children. */
const appended = (tag: string, patch: ForwardPatch): ReadonlyArray<View.Input<never, never>> => {
  const append = patch.append ?? [];
  if (append.length > 0 && VOID_TAGS.has(tag)) throw new Error(`A <${tag}> takes no children`);
  return append;
};

/**
 * The builder with `patch` applied. Any builder takes children through `View.withContent`. A patch
 * that writes no attribute keeps the builder, since `attrs` copies it whatever it writes.
 */
const patched = (node: Builder, patch: ForwardPatch): Builder => {
  const written = patch.attrs === undefined ? node : node.attrs(patch.attrs);
  const append = appended(written.tag, patch);
  return append.length === 0 ? written : View.withContent(written, append);
};

/**
 * Registers a `forward` hook on the builder a part takes, whatever its tag. The hook reads the
 * element and returns what to change: attributes to write or remove, and nodes to add after the
 * element's children. It cannot replace or drop the element, add a handler, or add a node that
 * sends a message or has requirements, so the builder's requirements stay the consumer's own. It
 * keeps the builder's own type, as `styled` does.
 *
 * Effect UI runs a builder's `forward` hooks last set first. So this hook sees what was chained on
 * the builder, before and after this call, and what every hook set after it wrote, but runs before
 * a hook set on the builder before this call, such as a consumer's `element.forward(...)` passed to
 * the part. That hook's writes come after this one's and win. A default that depends on what such
 * a hook writes, such as the children it adds, goes through `withFinished`.
 *
 * @param element - The consumer's builder.
 * @param hook - Reads the element and returns the change.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const withForward = <B extends View.PartTarget<string>>(
  element: B,
  hook: (node: ForwardedElement) => ForwardPatch
): ReturnType<B["attr"]> =>
  edited(element, (builder) =>
    builder.forward((node) => patched(node, hook({ tag: node.tag, elementAttrs: node.elementAttrs })))
  );

/** Writes `own` before the consumer's inline style, so a declaration of the consumer's wins. */
export const underStyle = (own: string, consumer: string | undefined): string =>
  consumer === undefined || consumer.trim() === "" ? own : `${own};${consumer}`;

/**
 * The consumer's element with a part's own inline style, such as its custom properties, under the
 * consumer's style.
 *
 * @param element - The consumer's element.
 * @param own - The part's own style.
 * @returns The element, which writes both.
 */
export const withOwnStyle = <B extends View.PartTarget<string>>(
  element: B,
  own: string
): ReturnType<B["attr"]> =>
  withForward(element, (node) => ({ attrs: { style: underStyle(own, node.elementAttrs.style) } }));

/**
 * Registers a `forward` hook that reads the finished element, after every other `forward` hook on
 * the builder has run, the consumer's included, and returns what to change, as `withForward`'s
 * does. Its change comes last, so it wins over what any hook wrote. Use it for a default that
 * depends on the element's final children or attributes, such as a glyph drawn only when the
 * consumer gives the element no children.
 *
 * Effect UI runs the first hook set on a builder last, on the element itself, even when a hook set
 * after it draws other markup around the element, such as a frame. This hook goes first in that
 * list, so it changes the element the part was given, never the frame, and every other hook runs
 * once.
 *
 * @param element - The consumer's builder.
 * @param hook - Reads the finished element and returns the change.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const withFinished = <B extends View.PartTarget<string>>(
  element: B,
  hook: (node: FinishedElement) => ForwardPatch
): ReturnType<B["attr"]> =>
  edited(element, (builder) =>
    // `forward` wraps the hook in the part layer the builder is drawn in, if any, so it is set
    // through `forward` and then moved to the front.
    finishingFirst(
      builder.forward((node) =>
        patched(
          node,
          hook({
            tag: node.tag,
            elementAttrs: node.elementAttrs,
            hasChildren: (node.content?.length ?? 0) > 0,
          })
        )
      )
    )
  );

/**
 * A copy of `hooked` with the `forward` hook set last moved to the front of its list, where Effect
 * UI runs it last, on the element itself, after every other hook on the builder.
 */
const finishingFirst = <B extends Parameters<typeof View.withFields>[0]>(hooked: B): B => {
  const hooks = hooked.hooks ?? [];
  const finishing = hooks.at(-1);
  if (finishing === undefined) return hooked;
  const first = View.withFields(hooked, {});
  // Upstream debt (#1434): `effect/ui` gives no way to set a hook that runs last, and
  // `withFields` types no `hooks`, the list `forward` appends to, so the copy takes the reordered
  // list by assignment. The copy is this call's own, and the list holds the same hooks.
  Object.assign(first, { hooks: [finishing, ...hooks.slice(0, -1)] });
  return first;
};

/**
 * Sets `place` as a `forward` hook that runs after every other `forward` hook on the builder, the
 * consumer's included, as `withFinished`'s hook does. Use it for a part that adds a node that sends
 * a message, such as a close button, after every child the consumer gives the element, however the
 * consumer gives it. `withFinished`'s `append` takes only message-free nodes.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param element - The consumer's builder.
 * @param place - Takes the finished element and returns it changed, such as with a child added.
 * @returns The builder with the hook.
 */
export const forwardLast = <Msg, R>(
  element: TagBuilder<Msg, R, "div">,
  place: (node: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">
): TagBuilder<Msg, R, "div"> => finishingFirst(element.forward(place));

/**
 * Writes each attribute of `defaults` that the element does not have when it is built, so an
 * attribute the consumer wrote wins, as a React caller's props do. It reads the element in a
 * `withForward` hook, so a value chained after this call counts. It keeps the builder's own type, as
 * `styled` does.
 *
 * @param element - The consumer's builder.
 * @param defaults - The attributes to write where the element has none.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const withDefaults = <B extends View.PartTarget<string>>(
  element: B,
  defaults: Readonly<Record<string, string>>
): ReturnType<B["attr"]> =>
  withForward(element, (node) => {
    const missing = Object.entries(defaults).filter(([name]) => node.elementAttrs[name] === undefined);
    return missing.length === 0 ? {} : { attrs: Object.fromEntries(missing) };
  });

/**
 * Writes `type="button"` on a `<button>` that names no `type` when it is built, so a part drawn on
 * the consumer's button submits no form unless the consumer wrote `type="submit"`. It leaves any
 * other tag, such as a link, as it is. It reads the element in a `withForward` hook, so a `type`
 * chained after this call counts. It keeps the builder's own type, as `styled` does.
 *
 * @param element - The consumer's builder, such as `h.button` or `h.a`.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const withButtonType = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  withForward(element, (node) =>
    node.tag === "button" && node.elementAttrs.type === undefined ? { attrs: { type: "button" } } : {}
  );

/** The options of the handlers `guardAriaDisabled` sets, which always cancel the default. */
const CANCEL = { preventDefault: "always" } as const;

/** A handler that sends nothing. */
const sendsNothing = (): undefined => undefined;

/**
 * Cancels the activation of an element built with `aria-disabled="true"`, as React Fuse's
 * `ariaDisabledGuard` does for Item and Card rows drawn on a link or a button. A link takes no
 * native `disabled`, so the row stops its own activation. It reads the attribute when the element
 * is built, so a value chained after this call counts. On a disabled element it sets `click` and
 * `auxclick` handlers that send nothing and always prevent the default: a click or Enter neither
 * follows a link nor sends the consumer's click message, and a middle-click opens no new tab. They
 * replace any `click` or `auxclick` handler of the consumer's. An element without it keeps its
 * handlers. It keeps the builder's own type, as `styled` does.
 *
 * @param element - The consumer's builder, such as `h.a`.
 * @returns The builder with the guard, typed as its `attr` returns it.
 */
export const guardAriaDisabled = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  edited(element, (builder) =>
    builder.forward((node) =>
      node.elementAttrs["aria-disabled"] === "true"
        ? // oxlint-disable-next-line fuse/no-consumer-layer-behavior -- the guard replaces the consumer's click and auxclick on purpose, with handlers that send nothing and prevent the default.
          node.on("click", sendsNothing, CANCEL).on("auxclick", sendsNothing, CANCEL)
        : node
    )
  );

/**
 * The tag of the builder a part takes, such as `"a"` for `h.a.class("x")`.
 *
 * @param element - The builder.
 * @returns The tag, or `undefined` for anything but an element builder.
 */
export const builderTag = (element: View.PartTarget<string>): string | undefined =>
  element instanceof View.ElementBuilder ? element.tag : undefined;

/**
 * The key set with `key` on the builder a part takes.
 *
 * @param element - The builder.
 * @returns The key, or `undefined` when the builder has none or is no element builder.
 */
export const builderKey = (element: View.PartTarget<string>): string | undefined =>
  element instanceof View.ElementBuilder ? element.elementKey : undefined;

/**
 * The key of the headless component that draws a part's builder. It is `key` when given, else the
 * key set on `element`, else `""`.
 *
 * @param key - The key the consumer gave the component.
 * @param element - The consumer's builder, `undefined` when the consumer gave none.
 * @returns The key.
 */
export const ownerKey = (key: string | undefined, element: View.PartTarget<string> | undefined): string =>
  key ?? (element === undefined ? undefined : builderKey(element)) ?? "";

/**
 * An attribute the consumer wrote on the builder a part takes, read when this is called, such as
 * the `aria-label` a ConfirmButton announces.
 *
 * @param element - The builder.
 * @param name - The attribute.
 * @returns The value, or `undefined` when the builder has none or is no element builder.
 */
export const builderAttribute = (element: View.PartTarget<string>, name: string): string | undefined =>
  element instanceof View.ElementBuilder ? element.elementAttrs[name] : undefined;
