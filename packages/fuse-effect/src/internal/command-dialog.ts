import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Dialog as KitDialog } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { commandVariants } from "@elmeragroup/fuse-core/components/command/command-variants";
import { commandStrings } from "@elmeragroup/fuse-core/components/command/intl/index";
import { overlayModalPopupClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { commandContentShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/command";

import type { Dialog, DialogParts } from "../dialog";
import { DialogFrame } from "./dialog-parts";
import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import { attributed } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("CommandDialog");

const slots = commandVariants();

/** What `content` draws around the palette: the popup's classes and name. */
export type CommandDialogContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
  /** The dialog's name, over `command.dialogLabel` in the locale. */
  readonly label?: string | undefined;
};

/**
 * The parts `CommandDialog` gives its `view`: Fuse's Dialog's, with `trigger` drawn as the palette's
 * trigger and `content` drawing the portal, the scrim and the palette's popup.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type CommandDialogParts<Msg> = Omit<DialogParts<Msg>, "popup" | "content"> & {
  /**
   * The consumer's `h.div`, drawn as the palette's popup near the top of the viewport. It is the
   * kit's popup drawn from the palette's recipe, as React Fuse's is Base UI's popup and not
   * `Dialog.Content`.
   */
  readonly popup: Component.Headless.Parts<typeof KitDialog>["popup"];
  /**
   * The portal, the scrim and the palette's popup around `body`, near the top of the viewport,
   * with no close button, or `undefined` while the dialog is closed. Closing unmounts `body`, so
   * the next opening starts with the highlight on the first match.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: CommandDialogContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * The command palette as a modal: Fuse's Dialog, whose `content` draws a palette-wide popup near
 * the top of the viewport with no close button, named `command.dialogLabel` in the locale unless
 * `label` names it. Escape closes it from any page, and focus returns to the trigger. Only a modal
 * dialog draws the scrim, as Fuse's Dialog decides. It returns the kit dialog call inside its
 * `LocaleReader`, so adding or dropping `locale` keeps the dialog.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - Fuse Dialog's options, with a `view` over the palette's dialog parts.
 * @returns The `LocaleReader` around the kit dialog.
 */
export const CommandDialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof Dialog<Msg, RV, RF>>[1], "view"> & {
    readonly view: (parts: CommandDialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, locale, ...dialogOptions } = options;
  const draw = (resolved: SupportedLocale) => {
    const strings = new LocalizedStringFormatter(resolved, commandStrings);
    return DialogFrame<Msg, RV, RF>(h, {
      ...dialogOptions,
      // The kit's popup drawn from the palette's recipe, as React Fuse's is Base UI's popup and not
      // `Dialog.Content`.
      popup: {
        class: cn(overlayModalPopupClass, commandContentShellClass, slots.content()),
        slot: "command-content",
      },
      view: (dialog) =>
        view({
          ...dialog,
          trigger: View.wrapPart(
            dialog.trigger,
            <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
              attributed(dialog.trigger(element), { "data-slot": "command-trigger" })
          ),
          content: (contentOptions, ...body) =>
            dialog.portal(h.div)?.children(
              // Only a modal dialog makes the page inert, so only it draws the scrim, as Fuse's
              // Dialog does: `modal: false`, `modal: "trap-focus"` and `topLayer: false` leave the
              // page clickable.
              dialogOptions.props.topLayer === false || (dialogOptions.props.modal ?? true) !== true
                ? undefined
                : dialog.backdrop(h.div),
              dialog
                .popup(
                  h.div
                    .attr("aria-label", contentOptions.label ?? strings.format("dialogLabel"))
                    .class(contentOptions.class)
                )
                .children(...body)
            ),
        }),
    });
  };
  // The dialog's name needs the locale before the kit's call. The reader stays outside whether or
  // not `locale` is set, so adding or dropping it keeps the dialog and the palette in it.
  return LocaleReader(h, {
    key: options.key,
    view: (reader) => draw(locale ?? reader.locale ?? DEFAULT_LOCALE),
  });
};
