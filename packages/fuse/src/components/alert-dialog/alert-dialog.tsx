"use client";

import { createContext, use, useLayoutEffect, useRef } from "react";
import type { ComponentProps, KeyboardEvent, ReactElement, ReactNode, RefObject } from "react";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";

import { alertDialogVariants } from "@elmeragroup/fuse-core/components/alert-dialog/alert-dialog-variants";
import { alertDialogStrings } from "@elmeragroup/fuse-core/components/alert-dialog/intl/index";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { Info } from "../../icons/generated/info";
import { WarningOctagon } from "../../icons/generated/warning-octagon";
import { useOverlayRootOverride } from "../../internal/overlay-exclusion";
import { Button } from "../button/button";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../dialog/dialog";
import type { DialogContentProps } from "../dialog/dialog";

// The Enter that submits a form often opens its confirmation while the key is still down, and focus
// moves to Cancel or the action. A native button activates on each auto-repeat keydown, so the
// held key would answer the dialog. Canceling a repeat's default keeps the button from activating,
// and a fresh press still answers. It runs in the capture phase, so a control in the content that
// stops the keydown's propagation cannot skip it, and ahead of a consumer's `onKeyDownCapture`, so
// its `preventBaseUIHandler()` cannot either.
function ignoreRepeatedEnter(event: KeyboardEvent<HTMLDivElement>): void {
  if (event.key === "Enter" && event.repeat) {
    event.preventDefault();
  }
}

// The popup keeps its enabled buttons through its exit transition, so a second press can land on the
// action or Cancel after the first one closed the dialog. Base UI writes `data-closed` on the popup in the
// commit that closes it. A dialog that opens again during the exit loses the attribute.
function isInClosingPopup(button: HTMLButtonElement): boolean {
  return button.closest('[role="alertdialog"]')?.hasAttribute("data-closed") === true;
}

// Whether the root's Content is performing its action. Content writes it, and the root reads it
// when Base UI asks to close. It is a ref, not state, because nothing renders from it.
const PerformingActionContext = createContext<RefObject<boolean> | null>(null);

/**
 * The alert dialog's root, in Base UI's alert-dialog mode. That mode is always modal and ignores
 * backdrop clicks, so a stray pointer cannot dismiss a confirmation the user must answer. Escape
 * closes it, except while its Content's `isPerformingAction` is set. Its props type omits `modal`
 * and `disablePointerDismissal`, so neither can be turned back on. Trigger and Content render
 * through the public Dialog parts, which read the same root context, so they keep Dialog's self
 * focus ring and its other behavior with `role="alertdialog"`.
 */
export function AlertDialogRoot({
  onOpenChange,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Root>): ReactElement {
  // An alert dialog in a SkeletonReveal's ghost stays closed: its root would lock the page's scroll.
  const override = useOverlayRootOverride();
  const performingActionRef = useRef(false);
  return (
    <PerformingActionContext value={performingActionRef}>
      <AlertDialogPrimitive.Root
        onOpenChange={(open, eventDetails) => {
          // Escape or Cancel while the action runs would close the dialog, and the user would then
          // see the action's result anyway. A close the consumer makes, through `actionsRef` or a
          // controlled `open`, still closes it.
          if (!open && performingActionRef.current && eventDetails.reason !== "imperative-action") {
            eventDetails.cancel();
            return;
          }
          onOpenChange?.(open, eventDetails);
        }}
        {...props}
        {...override}
      />
    </PerformingActionContext>
  );
}

/**
 * The button that opens the alert dialog. It passes its own `data-slot`, which wins because
 * Dialog's parts write theirs before they spread the rest.
 */
export function AlertDialogTrigger(props: ComponentProps<typeof AlertDialogPrimitive.Trigger>): ReactElement {
  return <DialogTrigger data-slot="alert-dialog-trigger" {...props} />;
}

export type AlertDialogContentProps = Omit<DialogContentProps, "showCloseButton" | "children"> & {
  /** The question the dialog asks, rendered in a `Dialog.Title`. */
  title: string;
  /**
   * The icon at the end of the title's first line. Defaults to WarningOctagon for a `destructive`
   * dialog and Info for a `neutral` one.
   */
  icon?: ReactNode;
  /**
   * The kind of confirmation, which sets the action button's variant and the fallback icon. A
   * `destructive` dialog opens with focus on Cancel. A `neutral` one opens with focus on the
   * action, or on Cancel while `isActionDisabled` is set. Pass `initialFocus` to focus another
   * element. It wins over both. Keep `"destructive"` for an action the user cannot undo.
   */
  variant?: "destructive" | "neutral";
  /**
   * What happens if the user confirms. It renders in a `Dialog.Description`, which the popup
   * names in `aria-describedby`.
   */
  children: ReactNode;
  /** The action button's label. Repeat the verb and object from the question. */
  actionLabel: string;
  /**
   * The cancel button's label. Defaults to `alertDialog.cancel` from the locale dictionary.
   * Override it when a more specific label helps, such as "Keep the contract".
   */
  cancelLabel?: string;
  /**
   * Called when the action button is clicked. The dialog stays open unless
   * `isAutomaticallyCloseOnActionEnabled` is set, so close it when the action is done. It is not
   * called for a press while the dialog closes, so a double click that closes the dialog runs the
   * action once.
   */
  onAction?: () => void;
  /**
   * Called when the cancel button is clicked. Cancel closes the dialog. It is not called while
   * `isPerformingAction` is set, because Cancel is disabled then, or for a press while the dialog
   * closes, so a double click calls it once.
   */
  onCancel?: () => void;
  /**
   * Whether the action is running. The action button shows as pending, as Button's `isPending`
   * does, and Cancel is disabled. Both stay focusable. While it is true, Escape and Cancel do not
   * close the dialog, and `AlertDialog.Root` does not call `onOpenChange` for them. A
   * `Dialog.Close` of the consumer's own inside the content still calls its `onClick`, but the
   * dialog stays open. An outside press never closes an alert dialog. To close the dialog from
   * code while it is true, set `open` to `false` on a controlled dialog, or pass `actionsRef` to
   * `AlertDialog.Root` and call `actionsRef.current?.close()`. Set `isPerformingAction` back to
   * `false` when the action settles, on failure as well as on success: that gives Escape and
   * Cancel back.
   */
  isPerformingAction?: boolean;
  /**
   * Whether the action button is disabled. Cancel stays enabled, unless `isPerformingAction` is
   * also true. Say in the description what the user must do to enable the action.
   */
  isActionDisabled?: boolean;
  /**
   * Whether the dialog closes when the action button is clicked. Leave it off for an action that
   * can fail, and close the dialog from `onAction` once the action succeeds.
   */
  isAutomaticallyCloseOnActionEnabled?: boolean;
};

/**
 * The alert dialog's popup, with its title, icon, description, cancel button and action button.
 * The popup cancels the default action of each auto-repeat of a held Enter, so the Enter that
 * submitted a form and opened the dialog cannot activate its buttons. A fresh Enter press can still
 * activate a focused, enabled button.
 */
export function AlertDialogContent({
  title,
  icon,
  variant = "destructive",
  children,
  actionLabel,
  cancelLabel,
  onAction,
  onCancel,
  isPerformingAction = false,
  isActionDisabled = false,
  isAutomaticallyCloseOnActionEnabled = false,
  className,
  initialFocus,
  backdropBlur = true,
  onKeyDownCapture,
  ...props
}: AlertDialogContentProps): ReactElement | null {
  const strings = useLocalizedStrings(alertDialogStrings);
  const performingActionRef = use(PerformingActionContext);
  // A layout effect, so the root sees the pending state before the browser paints the pending
  // button. A passive effect runs after that paint, and an Escape in between closed the dialog.
  useLayoutEffect(() => {
    if (performingActionRef === null) {
      return undefined;
    }
    performingActionRef.current = isPerformingAction;
    return () => {
      performingActionRef.current = false;
    };
  }, [performingActionRef, isPerformingAction]);
  // One `initialFocus` on the popup, not two mirroring `autoFocus` booleans: destructive
  // confirmations land on Cancel, neutral ones on the primary action, and a caller's own
  // `initialFocus` wins over both. A disabled action is natively disabled and cannot take focus,
  // and Base UI does not fall back when `.focus()` does nothing, so a neutral confirmation with
  // its action disabled lands on Cancel too.
  const actionRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const fallbackFocus = variant === "destructive" || isActionDisabled ? cancelRef : actionRef;
  const slots = alertDialogVariants({ variant });
  const fallbackIcon =
    variant === "destructive" ? (
      <WarningOctagon className={slots.icon()} />
    ) : (
      <Info className={slots.icon()} />
    );

  const actionButton = (
    <Button
      ref={actionRef}
      size="sm"
      variant={variant === "destructive" ? "destructive" : "default"}
      isPending={isPerformingAction}
      disabled={isActionDisabled}
      onClick={(event) => {
        if (!isInClosingPopup(event.currentTarget)) {
          onAction?.();
        }
      }}
      data-dialog-action-type="primary">
      {actionLabel}
    </Button>
  );

  return (
    <DialogContent
      className={className}
      initialFocus={initialFocus ?? fallbackFocus}
      backdropBlur={backdropBlur}
      onKeyDownCapture={(event) => {
        ignoreRepeatedEnter(event);
        onKeyDownCapture?.(event);
      }}
      {...props}
      role="alertdialog"
      showCloseButton={false}>
      <DialogHeader className={slots.header()}>
        <DialogTitle className={slots.title()}>{title}</DialogTitle>
        <div className={slots.titleLine()}>{icon ?? fallbackIcon}</div>
      </DialogHeader>
      <DialogDescription>{children}</DialogDescription>
      <DialogFooter>
        <AlertDialogPrimitive.Close
          disabled={isPerformingAction}
          render={
            <Button
              ref={cancelRef}
              size="sm"
              variant="ghost"
              focusableWhenDisabled={isPerformingAction}
              data-dialog-action-type="secondary"
            />
          }
          onClick={(event) => {
            if (!isInClosingPopup(event.currentTarget)) {
              onCancel?.();
            }
          }}>
          {cancelLabel ?? strings.format("cancel")}
        </AlertDialogPrimitive.Close>
        {isAutomaticallyCloseOnActionEnabled ? (
          <AlertDialogPrimitive.Close render={actionButton} />
        ) : (
          actionButton
        )}
      </DialogFooter>
    </DialogContent>
  );
}

AlertDialogRoot.displayName = "AlertDialog.Root";
AlertDialogTrigger.displayName = "AlertDialog.Trigger";
AlertDialogContent.displayName = "AlertDialog.Content";
