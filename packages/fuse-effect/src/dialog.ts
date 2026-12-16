/**
 * Fuse's Dialog for Effect UI: the kit's `Dialog`, drawn from Fuse's dialog and overlay recipes,
 * with Fuse's corner close button named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. Its `content` part draws the portal, the scrim, the popup and
 *   the corner close button at once, as React Fuse's `Dialog.Content` does, from the same `portal`,
 *   `backdrop`, `popup` and `close` parts the view gets, so a dialog the view composes from them
 *   draws the same markup.
 * - Parts: `dialog-trigger`, `dialog-portal`, `dialog-overlay`, `dialog-content`, `dialog-header`,
 *   `dialog-title`, `dialog-description` and `dialog-close`, as React Fuse writes them. The kit's
 *   parts keep their names and signatures. `backdrop` also takes `backdropBlur` and `popup` takes
 *   `size`, which React Fuse's `Dialog.Content` takes. React Fuse has no popup part of its own.
 * - Top layer: the kit's portal is a manual popover in the top layer, so a transformed or clipping
 *   ancestor does not confine the popup. That needs the Popover API, which sets this package's
 *   browser floor at Chrome 114, Safari 17 and Firefox 128. Without it the kit draws the popup in
 *   place.
 * - Modality: the kit makes the page outside inert and marks the popup `aria-modal`; Base UI hides
 *   the rest of the page with `aria-hidden`. Only a modal dialog draws the scrim: with
 *   `modal: false`, with `modal: "trap-focus"` and in place (`topLayer: false`) the kit leaves the
 *   page clickable, and this Dialog draws no scrim over it, a decided difference: React Fuse draws
 *   its scrim in every mode, and the scrim takes the presses of a non-modal dialog's page. Base UI draws focus guards; the kit keeps Tab inside
 *   without them. Focus moves into the popup on open and returns to the trigger on close, as in
 *   React Fuse.
 * - Opening focus: Fuse scrolls the control into view when the kit focuses it without scrolling.
 * - Forms: the portal stays where the dialog is drawn, so a dialog drawn inside a `<form>` belongs
 *   to it, and Enter in a dialog field submits that form. React Fuse moves the popup to the end of
 *   its theme scope.
 * - Moved content: inside a ListDetail's detail, a dialog the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled dialog closes with
 *   the Sheet or the pane it was in. A consumer that ignores it keeps the dialog open in the new
 *   layout.
 * - Strings: the close button's name is `closeLabel` when given, else the `close` string in the
 *   `locale` option, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Dialog as KitDialog } from "effect/ui/kit";
import * as View from "effect/ui/View";

import type { dialogContentVariants } from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import { isElement, windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { DialogFrame } from "./internal/dialog-parts";
import { listenerMount, mountPart } from "./internal/element-mount";
import { failureBoundary } from "./internal/failure-boundary";
import { cornerCloseButton } from "./internal/overlay-close";
import type { TagBuilder } from "./internal/styled";

type KitDialogParts = Component.Headless.Parts<typeof KitDialog>;

// The kit focuses with preventScroll. Remove this when it scrolls the first focus into view
// (#1557).
const ScrollOpeningFocus = listenerMount(
  "Fuse.Dialog.ScrollOpeningFocus",
  (popup) => {
    const { ownerDocument } = popup;
    const view = windowShowing(ownerDocument);
    if (view === null) return () => undefined;
    const reveal = ({ target }: FocusEvent) => {
      windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
      if (isElement(target) && target !== popup) {
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    const disarm = () => popup.removeEventListener("focusin", reveal, true);
    // The kit can skip focus, for example when another dialog opens above this one.
    const finish = () => {
      if (popup.hasAttribute("data-starting-style")) frame = view.requestAnimationFrame(finish);
      else disarm();
    };
    // The popup mount queues this frame before the portal hands off focus. Child mounts
    // and their microtasks have had a chance to focus a control by then.
    let frame = view.requestAnimationFrame(() => {
      if (popup.matches(":focus-within:not(:focus)")) return;
      popup.addEventListener("focusin", reveal, { capture: true, once: true });
      frame = view.requestAnimationFrame(finish);
    });
    return () => {
      windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
      disarm();
    };
  },
  { beforeCommit: true }
);

const OpeningFocus = mountPart("FuseDialogOpeningFocus", ScrollOpeningFocus);

/** The popup width Fuse's Dialog takes, `sm` to `10xl`. */
export type DialogSize = NonNullable<Parameters<typeof dialogContentVariants>[0]>["size"];

/** What the `backdrop` part draws besides the kit's scrim. */
export type DialogBackdropOptions = {
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
};

/** What the `popup` part draws besides the kit's popup. */
export type DialogPopupOptions = {
  /** The popup's maximum width, `md` when left out. */
  readonly size?: DialogSize | undefined;
};

/** What `content` draws around the children: the popup's classes, width, scrim and close button. */
export type DialogContentOptions = DialogBackdropOptions &
  DialogPopupOptions & {
    /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
    readonly class?: string | undefined;
    /** Whether the popup draws its corner close button. `true` when left out. */
    readonly showCloseButton?: boolean | undefined;
    /** The close button's accessible name, which wins over every locale's. */
    readonly closeLabel?: string | undefined;
  };

/**
 * The parts a Fuse dialog gives its `view`: the kit dialog's state and its parts, under the kit's
 * names and signatures, drawn from Fuse's dialog recipes, `header`, and `content`, which draws the
 * portal, scrim, popup and close button at once from those same parts.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type DialogParts<Msg> = Omit<
  KitDialogParts,
  "trigger" | "portal" | "backdrop" | "popup" | "title" | "description" | "close"
> & {
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly trigger: KitDialogParts["trigger"];
  /**
   * The consumer's `h.div`, drawn as the portal, or `undefined` while the dialog is closed. Inside a
   * SkeletonReveal's ghost or leaving content it is always `undefined`.
   */
  readonly portal: KitDialogParts["portal"];
  /**
   * The consumer's `h.div`, drawn as the scrim on the overlay layer, or `undefined` while the kit
   * draws none. Draw it only for a modal dialog in the top layer, as `content` does.
   */
  readonly backdrop: (<B extends View.PartTarget<"div">>(
    element: B,
    options?: DialogBackdropOptions
  ) => ReturnType<B["attr"]> | undefined) &
    Pick<KitDialogParts["backdrop"], "~R">;
  /** The consumer's `h.div`, drawn as the popup at the width `size` names. */
  readonly popup: (<B extends View.PartTarget<"div">>(
    element: B,
    options?: DialogPopupOptions
  ) => ReturnType<B["attr"]>) &
    Pick<KitDialogParts["popup"], "~R">;
  /** The consumer's heading, drawn as the title that names the popup. */
  readonly title: KitDialogParts["title"];
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: KitDialogParts["description"];
  /**
   * The consumer's `h.button`, drawn as a close button with Fuse's focus ring. It writes
   * `data-slot="dialog-close"` only when the element names no slot of its own.
   */
  readonly close: KitDialogParts["close"];
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <B extends View.PartTarget<"div">>(element: B) => ReturnType<B["attr"]>;
  /**
   * The portal, the scrim and the popup around `body`, with the corner close button after it, or
   * `undefined` while the dialog is closed. The kit's portal stays where the dialog is drawn, so a
   * field in a dialog drawn inside a `<form>` belongs to that form, and Enter in it submits the form.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: DialogContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's Dialog drawn on the kit's dialog. It returns the kit call inside the overlay exclusion
 * reader, which redraws the dialog whole when the scope it is drawn in starts or stops excluding.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the locale the close button is named in, and a `view` over
 *   the styled parts.
 * @returns The exclusion reader around the kit dialog.
 */
export const Dialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitDialog<Msg, RV, RF>>[1], "view"> & {
    /** The locale the default close button is named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    readonly view: (parts: DialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, ...kit } = options;
  // Only a modal dialog makes the page inert; `modal: "trap-focus"`, `modal: false` and a dialog in
  // place (`topLayer: false`, never modal) leave it clickable, so they draw no scrim over it. The
  // condition is the kit's own (`internal/modal.ts`, `modalOf`).
  const scrim = kit.props.topLayer !== false && (kit.props.modal ?? true) === true;
  return DialogFrame<Msg, RV | NoInfer<RF>, RF>(h, {
    ...kit,
    view: (parts) =>
      OpeningFocus(h, {
        ...failureBoundary(kit),
        view: (focus) => {
          const popup = View.wrapPart(
            parts.popup,
            <B extends View.PartTarget<"div">>(
              element: B,
              options?: DialogPopupOptions
            ): ReturnType<B["attr"]> => {
              const drawn = parts.popup(element, options);
              return parts.open && kit.props.initialFocus !== false ? focus.root(drawn) : drawn;
            }
          );
          return view({
            ...parts,
            popup,
            content: (contentOptions, ...body) =>
              parts.portal(h.div)?.children(
                scrim ? parts.backdrop(h.div, contentOptions) : undefined,
                popup(h.div.class(contentOptions.class), contentOptions).children(
                  ...body,
                  contentOptions.showCloseButton === false
                    ? undefined
                    : cornerCloseButton(h, parts.close, {
                        slot: "dialog-close",
                        key: "dialog-close-label",
                        closeLabel: contentOptions.closeLabel,
                        locale,
                      })
                )
              ),
          });
        },
      }),
  });
};
