/**
 * Fuse's AlertDialog for Effect UI: the kit's `AlertDialog`, drawn from Fuse's dialog, overlay and
 * alert dialog recipes, with Cancel named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component, the kit's `Dialog` with `role="alertdialog"`, always modal
 *   and always in the top layer. A press outside the popup does not close it, as in Base UI's alert
 *   dialog. The consumer owns `open`. The `content` part draws what React Fuse's
 *   `AlertDialog.Content` draws: the portal, the scrim, the popup, the title with its icon, the
 *   description, Cancel and the action. It composes the same `portal`, `backdrop`, `popup`,
 *   `title`, `description` and `close` parts the view gets, which keep the kit's names and
 *   signatures, drawn as Fuse's Dialog draws them; `backdrop` also takes `backdropBlur` and `popup`
 *   takes `size`.
 * - Parts: `alert-dialog-trigger`, then `dialog-portal`, `dialog-overlay`, `dialog-content`,
 *   `dialog-header`, `dialog-title`, `dialog-description` and `dialog-footer`, with Cancel and the
 *   action as `button` parts marked `data-dialog-action-type` `secondary` and `primary`, as React
 *   Fuse writes them. The popup has no corner close button, as in React Fuse.
 * - Top layer: the kit's portal is a manual popover in the top layer, as in Fuse's Dialog for
 *   Effect UI. The page outside is inert and the popup is `aria-modal`; Base UI hides the page
 *   with `aria-hidden` instead.
 * - Focus: on open it goes to Cancel for a `destructive` dialog and to the action for a `neutral`
 *   one, or to Cancel while `isActionDisabled` is set, as in React Fuse. The kit focuses the first
 *   element marked with its `initialFocus` part, so an element in the body marked that way wins, as
 *   React Fuse's `initialFocus` does. Tab stays inside, and focus returns to the trigger on close.
 * - Dismissal: Escape and Cancel send `RequestedClose`, with `escape-key` and `close-press`, except
 *   while `isPerformingAction` is set. A press outside, the scrim's included, sends nothing.
 * - Forms: the portal stays where the dialog is drawn, so a dialog drawn inside a `<form>` belongs
 *   to it. Cancel and the action are `type="button"` and submit nothing. The popup cancels each
 *   auto-repeat of a held Enter, so the Enter that submitted a form and opened the dialog cannot
 *   press Cancel or the action; a fresh press still does. The guard is on the `popup` part, so a
 *   dialog composed from `portal` and `popup` has it too. React Fuse moves the popup to the end of
 *   its theme scope.
 * - Closing: a press on the action `content` draws sends nothing while the popup closes, so a double
 *   press that closes the dialog sends `onAction` once, as in React Fuse. A button the consumer
 *   draws in a dialog composed from the parts has no such guard.
 * - Strings: Cancel's text is `cancelLabel` when given, else the `cancel` string in the `locale`
 *   option, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 * - Moved content: inside a ListDetail's detail, an alert the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled alert closes with
 *   the Sheet or the pane it was in. It sends it even while `isPerformingAction` holds, as the React
 *   alert unmounts. A consumer that ignores it keeps the alert open in the new layout.
 *
 * **Decided differences from React Fuse**
 *
 * - No `onCancel`, because the consumer's model owns `open`. Cancel is the kit's close part, so the consumer reads it as a `RequestedClose`
 *   with `close-press`.
 * - No `isAutomaticallyCloseOnActionEnabled`, for the same reason. The action sends `onAction`, and the consumer's
 *   `update` sets `open` to `false` for it when the dialog should close.
 * - `isPerformingAction` is an option of `AlertDialog`, beside `locale`, where React Fuse has it on
 *   `AlertDialog.Content`. The portal claims Escape and Android's back gesture while the alert is
 *   open and the action runs. The `onEmit` guard drops the kit's other `RequestedClose` events.
 *   While it is set, the action is a pending Button and Cancel is disabled and stays focusable, as
 *   in React Fuse. Escape, Cancel and, on Android, the back gesture send nothing, so the dialog
 *   stays open until the consumer sets `open` to `false` or clears `isPerformingAction`. The kit's
 *   close part still hears a press on the disabled Cancel, so the guard also covers that press.
 * - No `actionsRef`: the consumer closes the dialog by setting `open`.
 */
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import { DialogEvents, AlertDialog as KitAlertDialog } from "effect/ui/kit";
import * as Dismissal from "effect/ui/kit/Dismissal";
import * as Mount from "effect/ui/Mount";
import * as View from "effect/ui/View";

import { alertDialogVariants } from "@elmeragroup/fuse-core/components/alert-dialog/alert-dialog-variants";
import { alertDialogStrings } from "@elmeragroup/fuse-core/components/alert-dialog/intl/index";
import { dialogVariants } from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { Info } from "@elmeragroup/fuse-core/icons/phosphor/info";
import { WarningOctagon } from "@elmeragroup/fuse-core/icons/phosphor/warning-octagon";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { DialogBackdropOptions, DialogParts, DialogPopupOptions } from "./dialog";
import { decoratedDialogParts, dialogFooter } from "./internal/dialog-parts";
import { GuardRepeatedEnter } from "./internal/enter-repeat-guard";
import { failureBoundary } from "./internal/failure-boundary";
import { makeLocaleReader } from "./internal/locale-reader";
import { localizedLabel } from "./internal/overlay-close";
import { dismissedOverlay, makeOverlayExclusionReader, OverlayDismissal } from "./internal/overlay-exclusion";
import { phosphorIcon } from "./internal/phosphor-icon";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("AlertDialog");

const OverlayExclusionReader = makeOverlayExclusionReader("AlertDialog");

const warningIcon = phosphorIcon(WarningOctagon);
const infoIcon = phosphorIcon(Info);

// The kit tracks dismissal on the portal while dialog.mounted is true, including a held exit.
// Register right after the kit and update the reasons in place so replacing the popup or reopening
// during exit keeps the alert below newer dialogs. While open and pending, claim Escape and Android
// back before the kit can queue a close that arrives after the action finishes.
const HoldDismissal = Mount.makeStream(
  "Fuse.AlertDialog.HoldDismissal",
  { args: Dismissal.TrackDismissalArgs, beforeCommit: true },
  (portal, args, changes) =>
    isHTMLElement(portal) ? Stream.drain(Dismissal.trackDismissal(portal, args, changes)) : Stream.empty
);

const AlertGuards = Html.component({
  name: "FuseAlertDialogGuards",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    enter: p.part((b) => b.onMount(GuardRepeatedEnter())),
    hold: p.part((b, active: boolean) =>
      b.onMount(HoldDismissal({ reasons: active ? ["escape-key", "close-watcher"] : [] }))
    ),
  }),
});

/** The kind of confirmation, which sets the action's style, the fallback icon and the first focus. */
export type AlertDialogVariant = "destructive" | "neutral";

/**
 * What `content` draws: the question, the answers and the popup around them.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type AlertDialogContentOptions<Msg> = DialogBackdropOptions &
  DialogPopupOptions & {
    /** The question the dialog asks, drawn as the title that names the popup. */
    readonly title: string;
    /**
     * The icon at the end of the title's first line. `WarningOctagon` for a `destructive` dialog and
     * `Info` for a `neutral` one when left out.
     */
    readonly icon?: View.Input<Msg> | undefined;
    /**
     * The kind of confirmation, `destructive` when left out. A `destructive` dialog opens with focus
     * on Cancel and draws a destructive action. A `neutral` one opens with focus on the action, or on
     * Cancel while `isActionDisabled` is set.
     */
    readonly variant?: AlertDialogVariant | undefined;
    /** The action button's label. */
    readonly actionLabel: string;
    /**
     * The message the action button sends. The dialog stays open, so the consumer's `update` sets
     * `open` to `false` once the action is done. A press while the dialog closes sends nothing.
     */
    readonly onAction?: Msg | undefined;
    /**
     * Whether the action button is disabled. Cancel stays enabled, unless the dialog's
     * `isPerformingAction` is also set.
     */
    readonly isActionDisabled?: boolean | undefined;
    /** Cancel's text, which wins over every locale's. */
    readonly cancelLabel?: string | undefined;
    /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
    readonly class?: string | undefined;
  };

/**
 * The parts a Fuse alert dialog gives its `view`: the kit alert dialog's state and its parts, drawn
 * as Fuse's Dialog draws them with the trigger marked `alert-dialog-trigger` and the popup
 * guarding against a held Enter, and `content`, which draws the whole confirmation from those
 * same parts.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type AlertDialogParts<Msg> = Omit<DialogParts<Msg>, "header" | "footer" | "content"> & {
  /**
   * The portal, the scrim and the popup with the title, the icon, `body` as the description, Cancel
   * and the action, or `undefined` while the dialog is closed.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: AlertDialogContentOptions<Msg>,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

type KitAlertDialogOptions<Msg, RV, RF> = Parameters<typeof KitAlertDialog<Msg, RV, RF>>[1];

type AlertDialogEmit<Msg> = KitAlertDialogOptions<Msg, never, never>["onEmit"];

/** The consumer's event handling with every `RequestedClose` dropped, for an action that runs. */
const holdingClose =
  <Msg>(onEmit: AlertDialogEmit<Msg>): AlertDialogEmit<Msg> =>
  (event: DialogEvents) => {
    if (onEmit === undefined) return undefined;
    if (Predicate.isFunction(onEmit)) return event._tag === "RequestedClose" ? undefined : onEmit(event);
    switch (event._tag) {
      case "RequestedClose":
        return undefined;
      case "RequestedOpen":
        return onEmit.RequestedOpen(event);
      case "Settled":
        return onEmit.Settled(event);
    }
  };

/**
 * Fuse's AlertDialog drawn on the kit's alert dialog. It returns the kit call inside the overlay
 * exclusion reader, which redraws the dialog whole when the scope it is drawn in starts or stops
 * excluding.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the locale Cancel is named in, and a `view` over the parts.
 * @returns The exclusion reader around the kit alert dialog.
 */
export const AlertDialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitAlertDialogOptions<Msg, RV, RF>, "view"> & {
    /** The locale Cancel is named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    /**
     * Whether the action is running. The action button shows as pending, as Button's `pending`
     * does, and Cancel is disabled. Both stay focusable. While it is set, Escape, Cancel and, on
     * Android, the back gesture send no `RequestedClose`, so the dialog stays open. Setting `open`
     * to `false` still closes it. Clear it when the action settles, on failure as well as on
     * success, and Escape and Cancel close the dialog again.
     */
    readonly isPerformingAction?: boolean | undefined;
    readonly view: (parts: AlertDialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, isPerformingAction, ...kit } = options;
  const performing = isPerformingAction ?? false;
  const slots = dialogVariants();
  // Inside a SkeletonReveal's ghost or leaving content the dialog draws no portal, as Dialog. The
  // reader and the dismissal sit around the kit's call, so the kit's parts belong to one render of
  // its view.
  return OverlayExclusionReader(h, {
    key: kit.key,
    view: ({ excluded }) =>
      // An alert open where its content moves asks to close, even while its action runs, as a React
      // alert that unmounts with its old place closes. It asks through `OverlayDismissal`, in the
      // same loop as every other overlay in that content.
      OverlayDismissal(h, {
        key: "alert-dialog-dismissal",
        props: { open: kit.props.open },
        onEmit: {
          Dismissed: () => dismissedOverlay(kit.onEmit, DialogEvents.RequestedClose({ reason: "focus-out" })),
        },
        view: (): ReturnType<typeof KitAlertDialog<Msg, RV, RF>> =>
          KitAlertDialog(h, {
            ...kit,
            onEmit: performing ? holdingClose<Msg>(kit.onEmit) : kit.onEmit,
            view: (dialog) =>
              AlertGuards(h, {
                ...failureBoundary(kit),
                view: (guard) => {
                  const parts = decoratedDialogParts(
                    {
                      ...dialog,
                      portal: View.wrapPart(
                        dialog.portal,
                        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> | undefined => {
                          const portal = dialog.portal(element);
                          if (portal === undefined || !dialog.mounted) return portal;
                          return guard.hold(portal, dialog.open && performing);
                        }
                      ),
                      popup: View.wrapPart(
                        dialog.popup,
                        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
                          guard.enter(dialog.popup(element))
                      ),
                    },
                    { excluded, triggerSlot: "alert-dialog-trigger" }
                  );
                  return view({
                    ...parts,
                    content: (contentOptions, ...body) => {
                      if (excluded) return undefined;
                      const variant = contentOptions.variant ?? "destructive";
                      const isActionDisabled = contentOptions.isActionDisabled ?? false;
                      const alert = alertDialogVariants({ variant });
                      const focusesCancel = variant === "destructive" || isActionDisabled;
                      const cancel = localizedLabel(
                        h,
                        {
                          reader: LocaleReader,
                          key: "alert-dialog-cancel-label",
                          explicit: contentOptions.cancelLabel,
                          locale,
                          strings: alertDialogStrings,
                          name: "cancel",
                          // Cancel may hold focus, so a label that arrives later keeps the button.
                          keepReader: true,
                        },
                        (label) => {
                          // Cancel is a `button` part, as React Fuse's Cancel is a Button.
                          const close = parts.close(
                            h.button.attrs({ "data-slot": "button", "data-dialog-action-type": "secondary" })
                          );
                          return Button(h, {
                            element: focusesCancel ? dialog.initialFocus(close) : close,
                            variant: "ghost",
                            size: "sm",
                            props: { disabled: performing, focusableWhenDisabled: performing },
                          }).children(label);
                        }
                      );
                      const actionElement = h.button.attr("data-dialog-action-type", "primary");
                      const action = Button(h, {
                        element: focusesCancel ? actionElement : dialog.initialFocus(actionElement),
                        variant: variant === "destructive" ? "destructive" : "default",
                        size: "sm",
                        pending: performing,
                        props: { disabled: isActionDisabled },
                        // The kit makes a closing popup inert, but the browser can leave focus on the
                        // action until the next frame, so a second Enter would still press it.
                        onPress: dialog.open ? contentOptions.onAction : undefined,
                      }).children(contentOptions.actionLabel);
                      const icon =
                        contentOptions.icon ??
                        (variant === "destructive" ? warningIcon : infoIcon)(h, {
                          element: h.svg.class(alert.icon()),
                        });
                      return parts
                        .portal(h.div)
                        ?.children(
                          parts.backdrop(h.div, contentOptions),
                          parts
                            .popup(h.div.class(contentOptions.class), contentOptions)
                            .children(
                              h.div
                                .attrs({ "data-slot": "dialog-header" })
                                .class(cn(slots.header(), alert.header()))
                                .children(
                                  parts.title(h.h2).class(alert.title()).children(contentOptions.title),
                                  h.div.class(alert.titleLine()).children(icon)
                                ),
                              parts.description(h.p).children(...body),
                              dialogFooter(h.div).children(cancel, action)
                            )
                        );
                    },
                  });
                },
              }),
          }),
      }),
  });
};
