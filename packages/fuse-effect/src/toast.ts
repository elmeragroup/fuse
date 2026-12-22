/**
 * Fuse's Toast for Effect UI: the kit's `ToastProvider`, its toasts drawn from Fuse's toast recipe,
 * with Fuse's corner close button and the viewport named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: `Toast` draws the kit's headless `ToastProvider` inside the locale and exclusion readers.
 *   The provider keeps the toast list, the timers, the stacking variables and the ARIA, and the consumer
 *   draws the toasts from `toasts` with the styled parts. The kit's own `ToastProvider`, `ToastData`,
 *   `Toaster` and `ToasterRelay` are re-exported unchanged.
 * - Adding toasts: any `update` inside the view sends `RequestedAdd`, `RequestedUpdate` or
 *   `RequestedClose` with `$.send(ToastProvider, ...)`, and code outside the component tree posts
 *   through the `Toaster` service and a `ToasterRelay` drawn inside the view, as the kit documents.
 *   React Fuse adds toasts through an imperative manager, `useToastManager` or
 *   `createToastManager`. Its defaults come with Fuse's helpers: `requestToast` and
 *   `requestToastUpdate` build the requests for `$.send`, and `addToast`, `updateToast` and
 *   `withToast` post through the `Toaster`. They take React Fuse's statuses for `type`, give an
 *   `error` toast `high` priority and every other status `low` unless the toast sets `priority`,
 *   and an update that names `type` without `priority` takes the new status's priority, where
 *   `priority: undefined` keeps it. React Fuse's manager applies the same rule, from core. `addToast`
 *   mints a `fuse-toast-<n>` id when the toast has none, as React Fuse's module manager does.
 *   `withToast` is React Fuse's `promise` for an effect, with its `loading`, `success` and `error`
 *   options.
 * - Parts: `toast-viewport`, `toast-root`, `toast-content`, `toast-title`, `toast-description`,
 *   `toast-action` and `toast-close`, as React Fuse writes them. Each toast part takes the kit's
 *   `{ element, toast }`. `toast` draws React Fuse's built-in toast, the one its `Toast.Viewport`
 *   draws without children: the status icon, the title, the description, the consumer's action and
 *   the corner close button. `icon` draws the status icon alone and `closeButton` the corner close
 *   button alone. `action` and `close` draw a small Fuse Button that keeps a native `disabled` the
 *   consumer writes on the element, as React Fuse's `Toast.Action` and `Toast.Close` pass
 *   `disabled` to theirs.
 * - Status: a toast's `type` of `error`, `info`, `success`, `warning` or `loading` picks the
 *   recipe's colors and icon and is written as `data-status`; any other type, or none, is
 *   `neutral`. A `loading` toast never times out, in both.
 * - Placement: `placement` sets the viewport's position from the `sm` breakpoint up and writes
 *   `data-placement` on each toast, `bottom-right` when left out, as React Fuse's viewport does.
 *   The provider's `swipeDirections` default to the placement's: toward its edge and toward its
 *   side, or right for a centered stack.
 * - Top layer: the viewport is the kit's manual popover in the top layer, shown again whenever a
 *   dialog opens, so a toast stays above a modal and can be pressed. The wrapper resets the
 *   browser's popover box inline, so the recipe places it. React Fuse portals the viewport and
 *   raises it with `z-60`.
 * - Forms: a toast holds no form value. The viewport stays where the view draws it, so a toast drawn
 *   inside a `<form>` belongs to it; the kit's action and close parts are `type="button"`, so a press
 *   on them submits nothing. React Fuse portals the viewport out of any form.
 * - Focus: F6 moves focus into the viewport and back, Tab moves through the toasts and their
 *   buttons, and Escape closes the focused toast, as in Base UI.
 * - Tall toasts: each toast's content is capped at its share of the window, so the toasts shown now
 *   and their gaps fit it, and text taller than that scrolls in the content by touch, wheel or
 *   keyboard. Core's `shownToastCount` counts the shown toasts in both. A lone toast has the whole
 *   window, and a closing toast keeps its share until it is removed. The share never falls below a
 *   title line and two description lines, 4rem; where the shown toasts at that floor are taller than
 *   the window, the expanded stack passes its top edge, as it does with no cap. Three tall toasts do
 *   so where their 4rem of text each, their padding and the two gaps between them are taller than
 *   the window less one gutter, as React Fuse's `limit` gives in rem for each density. While it
 *   overflows, the content is a Tab stop with a focus ring and carries the kit's `data-swipe-ignore`,
 *   so a drag on it scrolls instead of swiping. Core's `watchToastOverflow` writes all three in both,
 *   Base UI's `data-base-ui-swipe-ignore` in React Fuse, and leaves any of them the consumer set.
 * - Measured height: a toast shows a new measured height at once, whatever `height` transition the
 *   root carries, as Base UI writes the height in the same task as its measure. The switch between
 *   collapsed and expanded still glides.
 * - Dismissal: the close parts, Escape, a swipe toward a `swipeDirections` direction and the
 *   timeout close a toast, and the provider emits `Dismissed`. A `RequestedClose` emits nothing.
 * - Strings: the viewport's name is the consumer's `aria-label`, else `notifications` in the
 *   `locale` option, else in the nearest `LocaleProvider`'s locale, else in `en-US`. The corner
 *   close button's name is `closeLabel`, else the shared `close` string in the same chain. The view
 *   is drawn inside a `LocaleReader` for this, with or without the option.
 *
 * **Decided differences from React Fuse**
 *
 * - `requestToast` takes the sender's `id`. An `update` stays pure, so it mints nothing, where
 *   both of React Fuse's managers mint one when `add` gets none. `addToast` mints one.
 * - The kit's own requests and `Toaster` methods apply none of React Fuse's defaults: a toast
 *   sent without Fuse's helpers is `low` unless it sets `priority`, whatever its `type`.
 * - `Toaster.close` takes an `id`; React Fuse's `close()` without one closes every toast.
 * - `withToast` settles on the effect's exit. A typed failure shows the `error` toast. A defect or
 *   an interruption shows no settled toast and closes the loading toast, and a `success` or
 *   `error` function that throws is a defect, where React Fuse's `promise` shows the error toast
 *   for any rejection, a throwing `success` function included. A throwing `error` function closes
 *   the loading toast in both. The `error` function of `withToast` gets the effect's typed error,
 *   where React Fuse's gets the rejection as an `Error`.
 * - No `actionProps` or `data`: `ToastData` holds the text, `type`, `timeout` and `priority`. The
 *   action is the consumer's button, drawn with the `action` part or the `toast` part's `action`
 *   option, and its message goes to the component whose view draws it, with the toast's `id`.
 * - No `onClose` or `onRemove` per toast: `Dismissed` reports a close by the user or the timeout.
 * - No `swipeDirection` on one toast: the kit takes the directions for every toast on the provider,
 *   where React Fuse's `Toast.Root` can replace its viewport's.
 * - Swipe directions come from `placement` at every width. React Fuse swipes down or right below
 *   `sm`, where every placement sits at the bottom. The kit reads `swipeDirections` only from the
 *   provider's props, which the provider's own view cannot change, so a top placement swipes up
 *   or toward its side there. Following the breakpoint inside `Toast` would need a component
 *   around the kit call, and `Toast` would no longer return the kit's own result. A consumer's
 *   own `props.swipeDirections` replaces the placement's.
 * - No `container`: the viewport stays where the view draws it, so it takes its theme from its own
 *   ancestors.
 * - A content height change adds two text-node mutations. The kit measures a toast again only when
 *   its width or subtree changes, so each time the watch measures a new height of the content, the
 *   `data-scrolls` flip included, it appends an empty text node to the content and removes it, to
 *   ask for the measure Base UI takes on its own. React Fuse adds nothing. A `MutationObserver` on
 *   the content gets one added and one removed empty `#text` record for each such height. A
 *   selection, an input's value, caret and focus, and the content's children stay as they were.
 *   Once the kit measures height changes, Fuse can drop these mutations. See #1724.
 * - A toast's timeout keeps running while a finger scrolls its overflowing content, so the toast can
 *   close under the finger. The swipe exclusion skips the kit's swipe pause, and the kit has no
 *   other pause for a touch that is not a tap, where React Fuse's toast stays. With a 3,000 ms
 *   timeout, the toast started to close at 3,038 ms with the finger still down.
 *   Issue #1724 tracks the missing pause.
 * - Base UI hides a high-priority toast with `aria-hidden` until it has focus, and a close button
 *   while the stack is collapsed. The kit keeps both exposed and turns off the high-priority
 *   toast's polite announcement with `aria-live="off"`, since its assertive region announces it.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { ToastProvider as KitToastProvider } from "effect/ui/kit";
import type { ToastItem } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import { toastLayer } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { toastStrings } from "@elmeragroup/fuse-core/components/toast/intl/index";
import {
  toastActionClass,
  toastCloseClass,
  toastRowClass,
  toastStatusOf,
  toastSwipeDirectionsFor,
  toastTextClass,
} from "@elmeragroup/fuse-core/components/toast/toast-classes";
import type {
  ToastPlacement,
  ToastRecipeStatus,
  ToastStatus,
} from "@elmeragroup/fuse-core/components/toast/toast-classes";
import { shownToastCount } from "@elmeragroup/fuse-core/components/toast/toast-count";
import { toastVariants, toastViewportVariants } from "@elmeragroup/fuse-core/components/toast/toast-variants";
import { watchToastOverflow } from "@elmeragroup/fuse-core/dom/toast/toast-overflow";
import { CheckCircle } from "@elmeragroup/fuse-core/icons/phosphor/check-circle";
import { Info } from "@elmeragroup/fuse-core/icons/phosphor/info";
import { SpinnerGap } from "@elmeragroup/fuse-core/icons/phosphor/spinner-gap";
import { Warning } from "@elmeragroup/fuse-core/icons/phosphor/warning";
import { WarningOctagon } from "@elmeragroup/fuse-core/icons/phosphor/warning-octagon";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import type { ButtonVariant } from "./button";
import type { SvgBuilder } from "./internal/bespoke-svg";
import { ENABLED, drawButton, nativeButtonAttributes } from "./internal/button-surface";
import { elementMount } from "./internal/element-mount";
import { failureBoundary } from "./internal/failure-boundary";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { cornerCloseLeaf } from "./internal/overlay-close";
import { phosphorIcon } from "./internal/phosphor-icon";
import { attributed, builderAttribute, styled, withFinished, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

export type { ToastPlacement, ToastStatus };
export { Toaster, ToasterRelay, ToastData, ToastProvider } from "effect/ui/kit";
export type { ToastItem, ToastRequest } from "effect/ui/kit";
export {
  addToast,
  requestToast,
  requestToastUpdate,
  updateToast,
  withToast,
} from "./internal/toast-requests";
export type {
  ToastAddOptions,
  ToastAddRequest,
  ToastEffectOptions,
  ToastRequestOptions,
  ToastUpdateOptions,
  ToastUpdateRequest,
} from "./internal/toast-requests";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";

const LocaleReader = makeLocaleReader("Toast");

/**
 * Asks the kit to measure the toast again. The kit measures a toast when its width changes or its
 * subtree's children or text change, and leaves a height-only change alone so a consumer's height
 * transition runs on. The watch calls this on each new height of the content it measures: the
 * recipe's cap moves it when the window's height or the number of shown toasts changes, and the
 * `data-scrolls` flip moves it by the scroll box's padding. It adds an empty text node to the
 * content and takes it out in the same task: the kit's observer sees the change, and the content
 * is as it was. The kit skips a measure that finds the height it had. Remove this workaround
 * when the kit measures height changes. See #1724.
 */
const remeasure = (content: HTMLElement): void => {
  const poke = content.ownerDocument.createTextNode("");
  content.append(poke);
  poke.remove();
};

/**
 * Lets a toast take a new measured height at once. The recipe glides a toast's height with its
 * move, so a toast behind the front one keeps a resting mouse covered while the stack expands or
 * collapses; see #1715. The kit writes a new `--toast-height` in a later task than its measure, often
 * a frame later, while the new text already shows, so a glide from the old height would draw the
 * text outside the toast. Each time the kit writes a new `--toast-height` on a measured toast whose
 * height follows it, the front one or any toast while the stack is expanded, this cancels the
 * height transition the write starts, in the microtask before the frame draws it. The toast then
 * takes its new height in that frame, as React Fuse's does. Expanding or collapsing the stack
 * leaves `--toast-height` as it is, so that height still glides.
 */
const snapMeasuredHeight = (root: HTMLElement): (() => void) => {
  const measured = () => root.style.getPropertyValue("--toast-height");
  let last = measured();
  const observer = new MutationObserver(() => {
    const next = measured();
    const remeasured = last !== "" && next !== "" && next !== last;
    last = next;
    if (!remeasured) return;
    // A collapsed toast behind the front one takes the front one's height, so its own measure
    // changes nothing it draws, and its glide to the front one's height keeps the mouse covered.
    if (!root.hasAttribute("data-expanded") && root.style.getPropertyValue("--toast-index") !== "0") return;
    for (const animation of root.getAnimations()) {
      if ("transitionProperty" in animation && animation.transitionProperty === "height") animation.cancel();
    }
  });
  observer.observe(root, { attributes: true, attributeFilter: ["style"] });
  return () => {
    observer.disconnect();
  };
};

/** Core's `watchToastOverflow` on a toast's content, which asks the kit to measure again. */
const ContentOverflowMount = elementMount("Fuse.Toast.ContentOverflow", (content) =>
  watchToastOverflow(content, "data-swipe-ignore", () => remeasure(content))
);

/** `snapMeasuredHeight` on a toast's root. */
const MeasuredHeightMount = elementMount("Fuse.Toast.MeasuredHeight", snapMeasuredHeight);

/**
 * Fuse's behavior on each toast, a part adding it in a layer of its own, so a consumer's `onMount`
 * on the same builder keeps its slot. `content` is a scroll box, a Tab stop and out of the kit's
 * swipe only while its text overflows the recipe's cap, and the kit measures the toast again
 * whenever the cap moves the content's height. `root` takes each new measured height at once.
 */
const ToastLayers = Html.component({
  name: "FuseToastLayers",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    content: p.part((b) => b.onMount(ContentOverflowMount())),
    root: p.part((b) => b.onMount(MeasuredHeightMount())),
  }),
});

const OverlayExclusionReader = makeOverlayExclusionReader("Toast");

/** The recipe's slots for each status, resolved once, as React Fuse resolves them. */
const STATUS_SLOTS = {
  neutral: toastVariants({ status: "neutral" }),
  error: toastVariants({ status: "error" }),
  info: toastVariants({ status: "info" }),
  success: toastVariants({ status: "success" }),
  warning: toastVariants({ status: "warning" }),
  loading: toastVariants({ status: "loading" }),
} satisfies Record<ToastRecipeStatus, ReturnType<typeof toastVariants>>;

/** The slots without a status axis. */
const { content: contentClass, title: titleClass, description: descriptionClass } = toastVariants();

/** Each status's icon, as React Fuse draws it. A neutral toast has none. */
const STATUS_ICONS = {
  neutral: undefined,
  error: phosphorIcon(WarningOctagon),
  info: phosphorIcon(Info),
  success: phosphorIcon(CheckCircle),
  warning: phosphorIcon(Warning),
  loading: phosphorIcon(SpinnerGap),
} satisfies Record<ToastRecipeStatus, ReturnType<typeof phosphorIcon> | undefined>;

/**
 * The browser's popover box, which the viewport would otherwise keep: its padding, border,
 * scrolling and canvas colors. The recipe sets the viewport's position and width, so those stay
 * with its classes.
 */
const VIEWPORT_BOX_RESET =
  "padding:0;border:0;overflow:visible;background:transparent;color:inherit;max-width:none;max-height:none";

/**
 * Base UI writes the swipe offsets on every toast, 0px at rest. The kit writes them only during a
 * swipe, and the recipe's transforms read them without a fallback, so the viewport declares them
 * at 0px for the toasts to inherit until a swipe sets their own.
 */
const SWIPE_AT_REST = "--toast-swipe-movement-x:0px;--toast-swipe-movement-y:0px";

type KitToastParts = Component.Headless.Parts<typeof KitToastProvider>;

type KitToastOptions<Msg, RV, RF> = Parameters<typeof KitToastProvider<Msg, RV, RF>>[1];

/** What `closeButton` draws: the corner close button's accessible name. */
export type ToastCloseButtonOptions = {
  /** The accessible name, which wins over every locale's `close` string. */
  readonly closeLabel?: string | undefined;
};

/** What the built-in toast draws besides the toast's own text. */
export type ToastBuiltInOptions<Msg> = ToastCloseButtonOptions & {
  /**
   * The toast's action button, under the description: it gets the styled `action` part's
   * `h.button` and adds its handler and label, such as
   * `(button) => button.on("click", Undo({ id: toast.id })).children("Undo")`. None when left out.
   */
  readonly action?:
    | ((element: TagBuilder<Msg, never, "button">) => TagBuilder<Msg, never, "button">)
    | undefined;
  /** Whether the toast draws its corner close button. `true` when left out. */
  readonly showCloseButton?: boolean | undefined;
};

/**
 * The parts a Fuse toast provider gives its `view`: the kit provider's `toasts` and `expanded`, its
 * parts drawn from Fuse's toast recipe with the kit's signatures, and the built-in toast.
 *
 * @template Msg - The message the provider's view sends.
 */
export type ToastParts<Msg> = KitToastParts & {
  /** Where the stack sits from the `sm` breakpoint up. */
  readonly placement: ToastPlacement;
  /**
   * The consumer's `h.div`, drawn as the landmark region that holds the toasts, placed by
   * `placement` and named in the active locale unless it has its own `aria-label`.
   */
  readonly viewport: KitToastParts["viewport"];
  /** The consumer's keyed `h.div`, drawn as one toast in its status's colors. */
  readonly root: KitToastParts["root"];
  /**
   * The consumer's `h.div`, drawn as the toast's body, which hides behind the front toast while the
   * stack is collapsed. Inside the viewport it is capped at the toast's share of the window, and
   * text taller than that scrolls in it.
   */
  readonly content: KitToastParts["content"];
  /** The consumer's element, drawn as the title that names the toast. React Fuse's is an `h2`. */
  readonly title: KitToastParts["title"];
  /** The consumer's element, drawn as the description. React Fuse's is a `p`. */
  readonly description: KitToastParts["description"];
  /** The consumer's `h.button`, drawn as the toast's action, a small outline Button. */
  readonly action: KitToastParts["action"];
  /** The consumer's `h.button`, drawn as a ghost Button with its own label that closes the toast. */
  readonly close: KitToastParts["close"];
  /** The status icon, decorative, or `undefined` for a neutral toast. */
  readonly icon: (toast: ToastItem) => SvgBuilder<Msg> | undefined;
  /** The ghost icon button in the toast's top-right corner that closes it, named in the active locale. */
  readonly closeButton: (
    toast: ToastItem,
    options?: ToastCloseButtonOptions
  ) => ReturnType<typeof cornerCloseLeaf<Msg>>;
  /**
   * React Fuse's built-in toast: the root and content, the status icon beside the title, the
   * description and the action, and the corner close button.
   */
  readonly toast: (toast: ToastItem, options?: ToastBuiltInOptions<Msg>) => TagBuilder<Msg, never, "div">;
};

/**
 * Fuse's toasts drawn on the kit's `ToastProvider`. An `update` inside the view reaches it with
 * `$.send(ToastProvider, ...)`.
 *
 * @template Msg - The message the provider's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit provider's options, `swipeDirections` defaulting to the placement's,
 *   the stack's placement, the locale the strings are in, and a `view` over the styled parts.
 * @returns The locale reader around the exclusion reader and the kit provider.
 */
export const Toast = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitToastOptions<Msg, RV, RF>, "view"> & {
    /** Where the stack sits from the `sm` breakpoint up, `bottom-right` when left out. */
    readonly placement?: ToastPlacement | undefined;
    /** The locale the viewport and close buttons are named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    readonly view: (parts: ToastParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, placement: chosenPlacement, props, ...kit } = options;
  const placement = chosenPlacement ?? "bottom-right";
  // The reader is drawn with or without a `locale` option, so an option that comes or goes keeps
  // the consumer's view and its components' state.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) =>
      // Inside a SkeletonReveal's ghost or leaving content the viewport, the kit's manual popover,
      // stays hidden, so no second region shows the toasts.
      OverlayExclusionReader(h, {
        view: ({ excluded }) =>
          KitToastProvider<Msg, RV | NoInfer<RF>, RF>(h, {
            ...kit,
            props: {
              ...props,
              swipeDirections: props?.swipeDirections ?? toastSwipeDirectionsFor(placement, true),
            },
            view: (provider) =>
              ToastLayers(h, {
                ...failureBoundary(kit),
                view: (layers) =>
                  view(
                    toastParts(
                      h,
                      provider,
                      placement,
                      locale ?? reader.locale ?? DEFAULT_LOCALE,
                      excluded,
                      layers
                    )
                  ),
              }),
          }),
      }),
  });
};

/**
 * A toast's button part drawn as a small Fuse Button that keeps the consumer's native `disabled`,
 * as React Fuse's `Toast.Action` and `Toast.Close` pass `disabled` on to their Button. The state is
 * read from the finished element, so a `disabled` chained after this call, such as the built-in
 * toast's `action` option's, counts. It draws on any builder the kit's part takes.
 */
const toastButton = <B extends View.PartTarget<"button">>(
  part: B,
  variant: ButtonVariant
): ReturnType<B["attr"]> =>
  withFinished(
    drawButton(part, { recipe: buttonVariants({ variant, size: "sm" }), size: "sm", status: ENABLED }),
    (node) => ({
      attrs: nativeButtonAttributes(
        node.elementAttrs.disabled === undefined ? ENABLED : { _tag: "Disabled", focusable: false },
        "button"
      ),
    })
  );

/** Fuse's parts over the kit provider's, with the strings in `locale` and `layers` on each toast. */
const toastParts = <Msg>(
  h: Html.H<Msg>,
  provider: KitToastParts,
  placement: ToastPlacement,
  locale: SupportedLocale,
  excluded: boolean,
  layers: {
    readonly content: <B extends View.PartTarget<"div">>(element: B) => B;
    readonly root: <B extends View.PartTarget<"div">>(element: B) => B;
  }
): ToastParts<Msg> => {
  const viewport: ToastParts<Msg>["viewport"] = (element) => {
    if (excluded) return excludedLayer(element);
    const named = attributed(
      element,
      builderAttribute(element, "aria-label") === undefined
        ? {
            "aria-label": new LocalizedStringFormatter(locale, toastStrings).format("notifications"),
            "data-slot": "toast-viewport",
          }
        : { "data-slot": "toast-viewport" }
    );
    return provider.viewport(
      styled(
        withForward(named, (node) => ({
          attrs: {
            style: [
              VIEWPORT_BOX_RESET,
              SWIPE_AT_REST,
              `--_toast-count:${shownToastCount(provider.toasts)}`,
              node.elementAttrs.style,
            ]
              .filter((part) => part !== undefined)
              .join(";"),
          },
        })),
        // The browser's popover sets `inset: 0`. Every placement sets `top`, `right` and `bottom`,
        // and from `sm` up a left or centered one sets `left`, so `left-auto` restores the rest.
        cn("left-auto", toastViewportVariants({ placement }), toastLayer, selfFocusRingClass)
      )
    );
  };
  const root: ToastParts<Msg>["root"] = ({ element, toast }) => {
    const status = toastStatusOf(toast.type);
    return provider.root({
      element: styled(
        attributed(layers.root(element), {
          "data-slot": "toast-root",
          "data-status": status,
          "data-placement": placement,
        }),
        STATUS_SLOTS[status].root()
      ),
      toast,
    });
  };
  const content: ToastParts<Msg>["content"] = ({ element, toast }) =>
    provider.content({
      element: styled(layers.content(element), contentClass(), { "data-slot": "toast-content" }),
      toast,
    });
  const title: ToastParts<Msg>["title"] = ({ element, toast }) =>
    provider.title({ element: styled(element, titleClass(), { "data-slot": "toast-title" }), toast });
  const description: ToastParts<Msg>["description"] = ({ element, toast }) =>
    provider.description({
      element: styled(element, descriptionClass(), { "data-slot": "toast-description" }),
      toast,
    });
  const action: ToastParts<Msg>["action"] = ({ element, toast }) =>
    toastButton(
      provider.action({
        element: styled(element, toastActionClass, { "data-slot": "toast-action" }),
        toast,
      }),
      "outline"
    );
  const close: ToastParts<Msg>["close"] = ({ element, toast }) =>
    toastButton(
      provider.close({
        element: styled(element, toastCloseClass, { "data-slot": "toast-close" }),
        toast,
      }),
      "ghost"
    );
  const icon: ToastParts<Msg>["icon"] = (toast) => {
    const status = toastStatusOf(toast.type);
    return STATUS_ICONS[status]?.(h, {
      element: h.svg
        .attrs({ "data-toast-icon": "true", "aria-hidden": "true" })
        .class(STATUS_SLOTS[status].icon()),
    });
  };
  const closeButton: ToastParts<Msg>["closeButton"] = (toast, closeOptions = {}) =>
    // The locale is already resolved, so the button needs no `LocaleReader` and no key: a view may
    // draw two for one toast, and `closeLabel` coming or going keeps the button mounted.
    cornerCloseLeaf(h, (element) => provider.close({ element, toast }), {
      slot: "toast-close",
      label:
        closeOptions.closeLabel ?? new LocalizedStringFormatter(locale, overlayCloseStrings).format("close"),
      class: toastCloseClass,
    });
  const toast: ToastParts<Msg>["toast"] = (item, builtIn = {}) =>
    root({ element: h.div, toast: item }).children(
      content({ element: h.div, toast: item }).children(
        h.div
          .class(toastRowClass)
          .children(
            icon(item),
            h.div
              .class(toastTextClass)
              .children(
                item.title === undefined
                  ? undefined
                  : title({ element: h.h2, toast: item }).children(item.title),
                item.description === undefined
                  ? undefined
                  : description({ element: h.p, toast: item }).children(item.description),
                builtIn.action === undefined
                  ? undefined
                  : builtIn.action(action({ element: h.button, toast: item }))
              )
          ),
        builtIn.showCloseButton === false ? undefined : closeButton(item, builtIn)
      )
    );
  return {
    toasts: provider.toasts,
    expanded: provider.expanded,
    placement,
    viewport,
    root,
    content,
    title,
    description,
    action,
    close,
    icon,
    closeButton,
    toast,
  };
};
