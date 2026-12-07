/**
 * Fuse's Skeleton and SkeletonReveal for Effect UI: a shape-only loading placeholder, and a
 * skeleton drawn from the real content that reveals the content over it.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. `Skeleton` takes the consumer's `h.div` and returns it, as the kit's
 *   parts do. `SkeletonReveal` is a headless component built as the kit builds its own: the
 *   consumer's model holds `loading`, the component's model holds the pane on screen and the panes
 *   on their way out, its mounts run core's `RevealMotion`, and the finished reveal is the
 *   `Revealed` event, which `onReveal` maps to the consumer's message. `makeSkeletonReveal({ data })`
 *   is React Fuse's data form, a factory as the kit's `makeSelect` is: its model keeps the last data
 *   shown, and `render` draws the data, the last data or `sample`, or three lines with none.
 * - Parts: `skeleton`, `aria-hidden`, with `data-skeleton-part="skeleton"` and the pulsing `muted`
 *   fill, as React Fuse writes it. The reveal draws React Fuse's markup: `skeleton-reveal` with
 *   `aria-busy`, the visually hidden `skeleton-reveal-label` while loading, then the panes, the
 *   current one first. A skeleton pane is `skeleton-reveal-skeleton`, hidden from assistive
 *   technology and inert, holding the `skeleton-reveal-ghost` and the `skeleton-reveal-bones`
 *   layer. A content pane is `skeleton-reveal-content`. Each holds the content in a
 *   `skeleton-reveal-fieldset` with no box and `role="none"`.
 * - Skeleton: the ghost is the content drawn unseen in the normal flow, so the skeleton takes the
 *   content's exact space, and core measures a bar for each line of its text and a block for each
 *   part with a block role, through the same table and font metrics React Fuse uses. The bones
 *   follow the ghost as it resizes, as its DOM changes, as an image loads and as the document's
 *   fonts change. Mark custom markup with `data-skeleton="block"` or `data-skeleton="ignore"`.
 * - Reveal: `reveal` is `smart`, `together` or `sequence`, as React Fuse's planner decides them.
 *   Under `smart` a client skeleton is held back 150 ms, content lands at once over a skeleton that
 *   was up a moment or while someone scrolls or types, and a refetch or small content crossfades.
 *   A skeleton in server HTML is on screen already, so hydration neither holds it nor lands content
 *   at once over it. The root eases to the new pane's height, at once under reduced motion.
 * - Name: the label is `label`, else `skeleton-reveal.loading` in the `locale` option, else in the
 *   nearest `LocaleProvider`'s locale, else in `en-US`. The root is `aria-busy` while loading.
 * - Forms: the ghost sits in a disabled fieldset, so its native controls are neither submitted nor
 *   validated. Content that gives way to a skeleton first moves its radios into groups of their own,
 *   and the skeleton goes in on the next render, so the ghost's copy of a checked radio never
 *   unchecks the radio still on screen. Leaving content sits in an inert fieldset, and its other
 *   listed controls get `form=""`, through core's exclusion module. A pane on its way out draws the
 *   content it drew last as the pane on screen, as React Fuse's does, so the renderer writes nothing
 *   into it. One observer still keeps it out of forms until the pane goes, for a component in the
 *   content that redraws itself: a control it inserts is detached, a rewritten `form` is cleared or
 *   points a radio back at its private group, and a rewritten `for` is removed. The ghost's radios
 *   take a private form and a private name made from their own, which an observer restores after
 *   each write, so a copy pointed at a live form or renamed joins no live group. A skeleton pane
 *   after the reveal's first one draws its ghost inside a private `<form>`, as React Fuse does, so
 *   a checked radio the content draws there is in a group of its own as it connects. A radio whose
 *   own `form` attribute names a live form still joins that form's group as it connects, before
 *   the observer runs, and unchecks a live radio of its name, in both renderers. Here, a component
 *   in leaving content that rewrites a checked radio's `form` to name a live form also unchecks a
 *   live radio of its name. The radio joins that form's group with the write, before the observer
 *   points it back.
 * - Overlays: each pane draws the content in a scope of its own. Fuse's Dialog, AlertDialog, Sheet,
 *   Popover, DropdownMenu, Select, Tooltip, NavigationMenu and PhoneNumberField's country list draw
 *   no popup inside the ghost or in leaving content, so they move no focus, lock no scroll and leave the page usable. Keep any
 *   popup of your own in the content closed while it loads.
 * - Focus: the skeleton is inert, and leaving content is inert from the swap on, so only the content
 *   on screen takes focus.
 *
 * **Decided differences from React Fuse**
 *
 * - The plain form takes the `content` to draw, and the consumer draws the last data shown, or a
 *   sample, from its own model. `refetch` tells the planner that a skeleton stands over data on
 *   screen, which the data form works out itself.
 * - Content about to give way to a skeleton stops following `content` from the render that asks
 *   for the skeleton, one render before it leaves, and draws what it drew at the render before.
 * - The ghost's radios carry private names, where React Fuse's keep the content's names.
 * - The reveal's first skeleton pane draws its ghost in place, without the private form, so a
 *   checked radio in it unchecks a live radio of its name as it connects. React Fuse draws that
 *   ghost in a form too, unless the pane hydrates from server HTML, whose parser drops a nested
 *   form and ends the outer form there. No view or `init` learns that it hydrates, so the first
 *   pane, which may be served, draws as a served one does.
 * - The root finds its panes by the id each pane's mount records, not by position, so an element of
 *   the consumer's in the root is left alone. A skeleton pane draws its bones into its own layer,
 *   so a reveal in the content keeps its bones apart from the outer reveal's.
 * - A skeleton replaces content one render after the props ask for it, while the content moves its
 *   radios apart. The root is `aria-busy` from the first of the two. React Fuse moves them before
 *   the commit that inserts the skeleton, which Effect UI has no hook for.
 * - Hydration is read from the markers Effect UI writes around each instance in server HTML, as no
 *   mount or `init` learns that it hydrates. A server skeleton in markup without them is held as a
 *   client one is, and a reveal the client builds fresh while its app still hydrates, such as one in
 *   a deferred instance, counts as served.
 * - An overlay in excluded content keeps the consumer's `open`: its trigger still reports the
 *   popup open, and a dialog still counts toward its parent's nested dialogs. React Fuse closes a
 *   dialog-family root that mounts there.
 * - A kit Field around the reveal still takes the reports of the controls in the ghost and in
 *   leaving content, because the kit's controls read the nearest Field above them and a pane
 *   cannot stand in for one. React Fuse hands them a detached Field. Put a Field inside the content
 *   rather than around the reveal.
 * - Siblings: give two reveals in one view their own `key`, or roots with keys of their own, as two
 *   kit components need.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";

import { skeletonRevealStrings } from "@elmeragroup/fuse-core/components/skeleton/intl/index";
import { skeletonClass } from "@elmeragroup/fuse-core/components/skeleton/skeleton-class";
import type { SkeletonRevealMode } from "@elmeragroup/fuse-core/components/skeleton/skeleton-reveal-plan";
import { BONES_ATTRIBUTE, GHOST_ATTRIBUTE } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import type { SkeletonPart } from "@elmeragroup/fuse-core/theme/tokens/skeleton-roles";

import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { OverlayExclusion } from "./internal/overlay-exclusion";
import { SkeletonRevealPanes } from "./internal/skeleton-reveal-panes";
import type { DrawnPane } from "./internal/skeleton-reveal-panes";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Skeleton");

export type { SkeletonRevealMode };

/**
 * Fuse's Skeleton: the consumer's `h.div` as a pulsing `muted` block, hidden from screen readers.
 * Size it and set any other corner with classes, such as `h-4 w-48` or `size-10 rounded-full`. Mark
 * the region that is loading with `aria-busy`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The consumer's `h.div`, `h.div` when left out.
 * @returns The `<div>` builder.
 */
export const Skeleton = <Msg, R = never>(
  h: { readonly div: TagBuilder<Msg, never, "div"> },
  options: { readonly element?: TagBuilder<Msg, R, "div"> | undefined } = {}
): TagBuilder<Msg, R, "div"> => {
  const element: TagBuilder<Msg, R, "div"> = options.element ?? h.div;
  return styled(element, skeletonClass, { "data-slot": "skeleton", "aria-hidden": "true" }).forward((node) =>
    node.attr("data-skeleton-part", "skeleton" satisfies SkeletonPart)
  );
};

/**
 * Options for `SkeletonReveal`.
 *
 * @template Msg - The message the content sends.
 * @template RV - What the content requires.
 */
export type SkeletonRevealOptions<Msg, RV> = {
  /**
   * Names the reveal and the `LocaleReader` around it. The root `element`'s own key when left out,
   * such as `h.div.key("orders")`. Give each reveal among siblings a distinct key, one way or the
   * other.
   */
  readonly key?: string | undefined;
  readonly props: {
    /** Whether the reveal shows the skeleton drawn from `content` instead of `content` itself. */
    readonly loading: boolean;
    /** How content replaces the skeleton. `smart` when left out. */
    readonly reveal?: SkeletonRevealMode | undefined;
    /**
     * Whether a skeleton drawn now stands over data already on screen, as for a refetch, so the
     * content crossfades back in.
     */
    readonly refetch?: boolean | undefined;
  };
  /** The text a screen reader reads while loading, such as "Loading invoices". */
  readonly label?: string | undefined;
  /** The locale of the default label, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The message sent once content has come in over a skeleton and finished arriving. */
  readonly onReveal?: (() => NoInfer<Msg> | undefined) | undefined;
  /** The consumer's `h.div`, drawn as the root. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, never, "div"> | undefined;
  /**
   * The content. While loading it is drawn unseen as the skeleton's ghost, so pass the last data
   * shown, or a sample, from the consumer's model.
   */
  readonly content: View.Content<NoInfer<Msg>, RV>;
};

const SKELETON_PANE_CLASS = cn("pointer-events-none relative select-none [overflow-anchor:none]");

/** A reveal's key: the one given, else the root element's own. */
const revealKey = <Msg, R>(key: string | undefined, element: TagBuilder<Msg, R, "div">): string | undefined =>
  key ?? (element instanceof View.ElementBuilder ? element.elementKey : undefined);

/**
 * Fuse's SkeletonReveal.
 *
 * @template Msg - The message the content sends.
 * @template RV - What the content requires.
 * @param h - The consumer's view helper.
 * @param options - `loading`, the reveal mode, the label, `onReveal`, the root and the content.
 * @returns The `LocaleReader` that draws the reveal's headless component.
 */
export const SkeletonReveal = <Msg, RV = never>(h: Html.H<Msg>, options: SkeletonRevealOptions<Msg, RV>) => {
  const { props, label, locale, onReveal, element = h.div, content } = options;
  const key = revealKey(options.key, element);
  const draw = (name: string) =>
    SkeletonRevealPanes(h, {
      key,
      props: { loading: props.loading, reveal: props.reveal, refetch: props.refetch },
      onEmit: { Revealed: () => onReveal?.() },
      view: (parts) => {
        // Each pane draws the content in a scope of its own, keyed by the pane, so two copies of the
        // content are distinct children, and the ghost and leaving content open no overlay.
        const scoped = (pane: DrawnPane) =>
          OverlayExclusion(h, {
            key: String(pane.id),
            props: { excluded: pane.kind === "skeleton" || pane.leaving },
            view: () => parts.held(pane, content),
          });
        const fieldset = (pane: DrawnPane) => {
          const ghost = pane.kind === "skeleton";
          const element = h.fieldset.attrs({
            "data-slot": "skeleton-reveal-fieldset",
            role: "none",
            disabled: ghost ? "" : undefined,
            inert: !ghost && pane.leaving ? "" : undefined,
            class: "contents",
          });
          return (ghost ? parts.ghostFieldset(element) : parts.contentFieldset(element, pane)).children(
            scoped(pane)
          );
        };
        const paneView = (pane: DrawnPane) =>
          pane.kind === "skeleton"
            ? parts
                .pane(
                  h.div.key(String(pane.id)).attrs({
                    "data-slot": "skeleton-reveal-skeleton",
                    "aria-hidden": "true",
                    inert: "",
                    class: SKELETON_PANE_CLASS,
                  }),
                  pane
                )
                .children(
                  // Layout-transparent, so the content lays out in the pane as it does in the
                  // content pane: a percentage height or width resolves against the same boxes.
                  // A pane after the first draws its ghost in a private form, so the ghost's radios
                  // join no live group as they connect. Only the first pane can be in server HTML,
                  // whose parser drops a nested form. The inner element matches React Fuse's markup.
                  h.div
                    .attrs({ "data-slot": "skeleton-reveal-ghost", [GHOST_ATTRIBUTE]: "", class: "contents" })
                    .children(
                      pane.id === 0
                        ? fieldset(pane)
                        : h.form.class("contents").children(h.div.class("contents").children(fieldset(pane)))
                    ),
                  parts.bones(
                    h.div.attrs({
                      "data-slot": "skeleton-reveal-bones",
                      [BONES_ATTRIBUTE]: "",
                      class: "absolute inset-0",
                    })
                  )
                )
            : // While a swap is under way neither content pane anchors a scrolled ancestor's
              // scroll, as in React Fuse.
              parts
                .pane(
                  h.div.key(String(pane.id)).attrs({
                    "data-slot": "skeleton-reveal-content",
                    class: parts.swapping ? "[overflow-anchor:none]" : undefined,
                  }),
                  pane
                )
                .children(fieldset(pane));
        return styled(parts.root(element), "relative isolate").children(
          parts.loading
            ? h.span.attrs({ "data-slot": "skeleton-reveal-label", class: "sr-only" }).children(name)
            : null,
          ...parts.panes.map(paneView)
        );
      },
    });
  // The reader stays outside whether or not `label` or `locale` is set, so adding or dropping either
  // keeps the reveal and the content it draws.
  return LocaleReader(h, {
    key,
    view: (reader) =>
      draw(
        label ??
          new LocalizedStringFormatter(
            locale ?? reader.locale ?? DEFAULT_LOCALE,
            skeletonRevealStrings
          ).format("loading")
      ),
  });
};

/**
 * Options for a data reveal from `makeSkeletonReveal`.
 *
 * @template T - The data the reveal shows.
 * @template Msg - The message the content sends.
 * @template RV - What the content requires.
 */
export type SkeletonRevealDataOptions<T, Msg, RV> = {
  /** Names the reveal, the root `element`'s own key when left out, as for `SkeletonReveal`. */
  readonly key?: string | undefined;
  readonly props: {
    /** The data to show. The skeleton shows while it is `null`. */
    readonly data: T | null;
    /** The stand-in for `data` that draws the skeleton before any data has loaded. */
    readonly sample?: T | undefined;
    /** Whether the skeleton also shows over `data`, as for a refetch. It is drawn from the data on screen. */
    readonly loading?: boolean | undefined;
    /** How content replaces the skeleton. `smart` when left out. */
    readonly reveal?: SkeletonRevealMode | undefined;
  };
  /** The text a screen reader reads while loading, as for `SkeletonReveal`. */
  readonly label?: string | undefined;
  /** The locale of the default label, as for `SkeletonReveal`. */
  readonly locale?: SupportedLocale | undefined;
  /** The message sent once content has come in over a skeleton and finished arriving. */
  readonly onReveal?: (() => NoInfer<Msg> | undefined) | undefined;
  /** The consumer's `h.div`, drawn as the root. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, never, "div"> | undefined;
  /**
   * Draws the data, or the stand-in the skeleton is drawn from: the data on screen, the last data
   * shown, or `sample`. With none of them, the skeleton draws three lines of text instead and does
   * not call it.
   */
  readonly render: (data: T) => View.Content<NoInfer<Msg>, RV>;
};

/** Three lines of text, for a skeleton with no data, last data or sample to draw from. */
const fallbackLines = <Msg>(h: Html.H<Msg>) =>
  h.div
    .class("flex flex-col gap-2 py-1")
    .children(
      h.div.attrs({ "data-skeleton": "block", class: "h-3 w-full rounded-md" }),
      h.div.attrs({ "data-skeleton": "block", class: "h-3 w-11/12 rounded-md" }),
      h.div.attrs({ "data-skeleton": "block", class: "h-3 w-3/5 rounded-md" })
    );

/**
 * Creates Fuse's SkeletonReveal for data the schema describes, React Fuse's data form. The reveal
 * keeps the last data shown in its model, so a reload's skeleton is drawn from it. Create it once
 * at module level, as the kit's factories: each call creates a new component.
 *
 * @template T - The data the reveal shows.
 * @template E - The data's encoded form.
 * @param options - The schema of the data.
 * @returns The data reveal: `data`, `sample`, `loading` and the reveal mode as props, and `render`.
 */
export const makeSkeletonReveal = <T, E>(options: { readonly data: Schema.Codec<T, E> }) => {
  const Shown = Schema.NullOr(options.data);
  const MemoryMessage = UiSchema.TaggedEnum({ Shown: { value: options.data } });
  type MemoryMessage = typeof MemoryMessage.Type;
  /** Reports each new value the content shows, so the model keeps it as the last data shown. */
  const Remember = Mount.makeStream(
    "Fuse.SkeletonReveal.Remember",
    { args: { shown: Shown } },
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the mount reads no node, and a part's decoration builder has no node type
    (_node: unknown, args, changes) =>
      Stream.callback<MemoryMessage>((queue) => {
        const report = ({ shown }: { readonly shown: T | null }): void => {
          if (shown !== null) Queue.offerUnsafe(queue, MemoryMessage.Shown({ value: shown }));
        };
        report(args);
        return Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => report(next))));
      })
  );
  const Memory = Html.component({
    name: "FuseSkeletonRevealData",
    props: Schema.Struct({ shown: Shown }),
    model: Schema.Struct({ last: Shown }),
    message: MemoryMessage,
  }).make({
    init: ({ props }) => ({ last: props.shown }),
    update: { Shown: ($, { value }) => $.set({ last: value }) },
    parts: (p, model) => {
      const remember = p.part("div", (b) => b.onMount(Remember({ shown: p.props.shown })));
      const { last } = model;
      return {
        /** The data the skeleton is drawn from: `data`, else the last data shown, else `sample`. */
        standIn: (data: T | null, sample: T | undefined): T | null => data ?? last ?? sample ?? null,
        /** The consumer's root, which reports the data the content shows. */
        root: <Msg, R = never>(element: TagBuilder<Msg, R, "div">): TagBuilder<Msg, R, "div"> =>
          remember(element),
      };
    },
  });
  return <Msg, RV = never>(h: Html.H<Msg>, revealOptions: SkeletonRevealDataOptions<T, Msg, RV>) => {
    const { props, label, locale, onReveal, element = h.div, render } = revealOptions;
    const key = revealKey(revealOptions.key, element);
    const { data, sample, loading = false, reveal } = props;
    const shown = data !== null && !loading ? data : null;
    return Memory(h, {
      key,
      props: { shown },
      view: (memory) => {
        const standIn = memory.standIn(data, sample);
        return SkeletonReveal<Msg, RV>(h, {
          key,
          props: { loading: shown === null, reveal, refetch: data !== null && loading },
          label,
          locale,
          onReveal,
          element: memory.root(element),
          content: standIn === null ? fallbackLines(h) : render(standIn),
        });
      },
    });
  };
};
