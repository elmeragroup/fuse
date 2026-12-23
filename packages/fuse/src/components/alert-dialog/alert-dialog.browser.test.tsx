import { createRef, useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { whileKeyHeld } from "../../../test/key-hold";
import { SUPPORTED_LOCALES, withLocale } from "../../../test/locale-matrix";
import { overlayBackdropOf, renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { Form } from "../form/form";
import { TextField } from "../text-field/text-field";
import type { AlertDialogContentProps } from "./alert-dialog";
import { AlertDialog } from "./index";

type AlertDialogActions = NonNullable<
  NonNullable<ComponentProps<typeof AlertDialog.Root>["actionsRef"]>["current"]
>;

const CANCEL_COPY = {
  "nb-NO": "Avbryt",
  "sv-SE": "Avbryt",
  "en-US": "Cancel",
  "fi-FI": "Peruuta",
} as const;

const CLOSE_COPY = {
  "nb-NO": "Lukk",
  "sv-SE": "Stäng",
  "en-US": "Close",
  "fi-FI": "Sulje",
} as const;

const TITLE = "Delete this order?";
const ACTION = "Delete";
const BODY = "This permanently removes the order.";

function ConfirmDialog({
  onOpenChange,
  title = TITLE,
  actionLabel = ACTION,
  children = BODY,
  ...contentProps
}: {
  onOpenChange?: (open: boolean) => void;
  title?: string;
  actionLabel?: string;
  children?: ReactNode;
  icon?: ReactNode;
  variant?: "destructive" | "neutral";
  cancelLabel?: string;
  onAction?: () => void;
  onCancel?: () => void;
  isPerformingAction?: boolean;
  isActionDisabled?: boolean;
  isAutomaticallyCloseOnActionEnabled?: boolean;
}) {
  return (
    <AlertDialog.Root onOpenChange={onOpenChange}>
      <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
      <AlertDialog.Content title={title} actionLabel={actionLabel} {...contentProps}>
        {children}
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}

async function openConfirm(name = TITLE): Promise<HTMLElement> {
  await userEvent.click(page.getByRole("button", { name: "Delete order", exact: true }).element());
  // Base UI mounts the popup a frame or more after the click.
  await expect.element(page.getByRole("alertdialog", { name })).toBeInTheDocument();
  const dialog = page.getByRole("alertdialog", { name }).element();
  if (!(dialog instanceof HTMLElement)) {
    throw new Error("expected the popup");
  }
  return dialog;
}

describe("AlertDialog", () => {
  it("opens as alertdialog named by its title, not as dialog, and wires describedby", async () => {
    const onOpenChange = vi.fn();
    renderThemed(withLocale("en-US", <ConfirmDialog onOpenChange={onOpenChange} />));

    const dialog = await openConfirm();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true);
    expect(dialog.getAttribute("role")).toBe("alertdialog");
    expect(dialog.getAttribute("data-slot")).toBe("dialog-content");
    expect(page.getByRole("dialog").query()).toBeNull();

    const description = page.getByText(BODY, { exact: true }).element();
    expect(dialog.getAttribute("aria-describedby")).toBe(description.id);
  });

  it("focuses Cancel for destructive confirmation, traps focus, and restores the trigger on Escape", async () => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <button type="button">Behind</button>
          <ConfirmDialog />
        </>
      )
    );
    const behind = page.getByRole("button", { name: "Behind", exact: true }).element();
    const dialog = await openConfirm();
    await expect.element(page.getByRole("button", { name: "Cancel", exact: true })).toHaveFocus();

    const tabbables = [...dialog.querySelectorAll<HTMLElement>("button")];
    expect(tabbables.length).toBeGreaterThan(1);
    const first = tabbables[0];
    const last = tabbables.at(-1);
    if (first === undefined || last === undefined) {
      throw new Error("expected tabbable controls");
    }

    last.focus();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
    await userEvent.keyboard("{Tab}");
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(document.activeElement).toBe(first);
    });

    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(last);
    });
    expect(behind.contains(document.activeElement)).toBe(false);

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
    await expect.element(page.getByRole("button", { name: "Delete order", exact: true })).toHaveFocus();
  });

  it("stays open on a backdrop click", async () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    renderThemed(withLocale("en-US", <ConfirmDialog onOpenChange={onOpenChange} />));
    const dialog = await openConfirm();
    const backdrop = overlayBackdropOf(dialog);

    // The corner sits clear of the centered popup, so the pointer lands on the backdrop.
    await userEvent.click(backdrop, { position: { x: 2, y: 2 } });
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true]);
    expect(dialog.hasAttribute("data-open")).toBe(true);
  });

  function CustomFocus() {
    const targetRef = useRef<HTMLSpanElement>(null);
    return (
      <AlertDialog.Root>
        <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
        <AlertDialog.Content title={TITLE} actionLabel={ACTION} initialFocus={targetRef}>
          <span ref={targetRef} tabIndex={-1}>
            Custom focus target
          </span>{" "}
          {BODY}
        </AlertDialog.Content>
      </AlertDialog.Root>
    );
  }

  it.each([
    [
      "the primary action for a neutral confirmation",
      <ConfirmDialog key="neutral" variant="neutral" />,
      () => page.getByRole("button", { name: ACTION, exact: true }),
    ],
    [
      "Cancel for a neutral confirmation whose action is disabled",
      <ConfirmDialog key="neutral-disabled" variant="neutral" isActionDisabled />,
      () => page.getByRole("button", { name: "Cancel", exact: true }),
    ],
    [
      "a caller's initialFocus over the variant default",
      <CustomFocus key="custom" />,
      () => page.getByText("Custom focus target", { exact: true }),
    ],
  ] as const)("focuses %s", async (_label, dialog, target) => {
    renderThemed(withLocale("en-US", dialog));
    await openConfirm();
    await expect.element(target()).toHaveFocus();
  });

  it("fires onAction without closing by default, and closes when close-on-action is enabled", async () => {
    const onAction = vi.fn();
    const { rerender } = renderThemed(withLocale("en-US", <ConfirmDialog onAction={onAction} />));
    await openConfirm();
    await userEvent.click(page.getByRole("button", { name: ACTION, exact: true }).element());
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(page.getByRole("alertdialog", { name: TITLE }).element()).toBeTruthy();

    rerender(withLocale("en-US", <ConfirmDialog onAction={onAction} isAutomaticallyCloseOnActionEnabled />));
    expect(page.getByRole("alertdialog", { name: TITLE }).element()).toBeTruthy();
    await userEvent.click(page.getByRole("button", { name: ACTION, exact: true }).element());
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it.each([
    { button: ACTION, callback: "onAction" },
    { button: "Cancel", callback: "onCancel" },
  ] as const)(
    "calls $callback once when a second press lands while the dialog closes",
    async ({ button, callback }) => {
      const callbacks = { onAction: vi.fn(), onCancel: vi.fn() };
      renderThemed(
        withLocale(
          "en-US",
          <AlertDialog.Root>
            <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
            <AlertDialog.Content
              title={TITLE}
              actionLabel={ACTION}
              {...callbacks}
              isAutomaticallyCloseOnActionEnabled
              // The exit outlasts the test, so the second press always lands in it.
              style={{ transition: "opacity 60s" }}>
              {BODY}
            </AlertDialog.Content>
          </AlertDialog.Root>
        )
      );
      const dialog = await openConfirm();
      const pressed = roleNamed("button", button);
      pressed.click();
      await expect.element(dialog).toHaveAttribute("data-closed");
      pressed.click();
      expect(callbacks[callback]).toHaveBeenCalledTimes(1);
    }
  );

  it("fires onCancel and always closes from the cancel button", async () => {
    const onCancel = vi.fn();
    renderThemed(withLocale("en-US", <ConfirmDialog onCancel={onCancel} />));
    await openConfirm();
    await userEvent.click(page.getByRole("button", { name: "Cancel", exact: true }).element());
    expect(onCancel).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
  });

  it("resolves cancel copy from the dictionary in every locale, lets cancelLabel win, and renders no corner close button", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { unmount } = renderThemed(withLocale(locale, <ConfirmDialog />));
      await openConfirm();
      expect(
        page.getByRole("button", { name: CANCEL_COPY[locale], exact: true }).element(),
        locale
      ).toBeTruthy();
      expect(page.getByRole("button", { name: CLOSE_COPY[locale], exact: true }).query(), locale).toBeNull();
      unmount();
    }

    const { unmount } = renderThemed(withLocale("nb-NO", <ConfirmDialog cancelLabel="Keep it" />));
    await openConfirm();
    expect(page.getByRole("button", { name: "Keep it", exact: true }).element()).toBeTruthy();
    expect(page.getByRole("button", { name: "Avbryt", exact: true }).query()).toBeNull();
    unmount();
  });

  it.each([
    ["shows Button pending on the action button and holds Cancel", { isPerformingAction: true }, true],
    ["disables the action button without disabling Cancel", { isActionDisabled: true }, false],
  ] as const)("%s", async (_label, actionState, pending) => {
    renderThemed(withLocale("en-US", <ConfirmDialog {...actionState} />));
    await openConfirm();
    const action = roleNamed("button", ACTION);
    const cancel = roleNamed("button", "Cancel");
    expect(action.hasAttribute("data-pending")).toBe(pending);
    // Pending keeps both buttons focusable and blocks them through aria-disabled; a plain
    // disabled action is natively disabled, which needs no aria-disabled.
    expect(action.hasAttribute("disabled")).toBe(!pending);
    expect(action.getAttribute("aria-disabled")).toBe(pending ? "true" : null);
    expect(cancel.hasAttribute("disabled")).toBe(false);
    expect(cancel.getAttribute("aria-disabled")).toBe(pending ? "true" : null);
    // A destructive dialog opens on Cancel, a tab stop that Tab and Shift+Tab return to.
    expect(cancel.tabIndex).toBeGreaterThanOrEqual(0);
    await expect.element(cancel).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab({ shift: true });
    // With the action disabled, focus can briefly land on a focus guard, and Base UI returns it to
    // Cancel on the next frame, so wait for focus rather than read it at once.
    await expect.element(cancel).toHaveFocus();
  });

  function ControlledConfirm({
    isPerformingAction,
    onCancel,
  }: {
    isPerformingAction: boolean;
    onCancel: () => void;
  }) {
    const [open, setOpen] = useState(false);
    return (
      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
        <AlertDialog.Content
          title={TITLE}
          actionLabel={ACTION}
          isPerformingAction={isPerformingAction}
          onCancel={onCancel}>
          {BODY}
        </AlertDialog.Content>
      </AlertDialog.Root>
    );
  }

  const DIALOGS = {
    uncontrolled: (isPerformingAction: boolean, onCancel: () => void) => (
      <ConfirmDialog isPerformingAction={isPerformingAction} onCancel={onCancel} />
    ),
    controlled: (isPerformingAction: boolean, onCancel: () => void) => (
      <ControlledConfirm isPerformingAction={isPerformingAction} onCancel={onCancel} />
    ),
  } as const;

  const DISMISSALS = {
    Escape: () => userEvent.keyboard("{Escape}"),
    // Forced: Playwright waits for an aria-disabled button to enable, and the press must land.
    Cancel: () => userEvent.click(roleNamed("button", "Cancel"), { force: true }),
  } as const;

  it.each([
    ["Escape", "uncontrolled"],
    ["Escape", "controlled"],
    ["Cancel", "uncontrolled"],
    ["Cancel", "controlled"],
  ] as const)(
    "ignores %s while its action runs and closes on Escape once it ends (%s)",
    async (dismissal, mode) => {
      const onCancel = vi.fn();
      const { rerender } = renderThemed(withLocale("en-US", DIALOGS[mode](true, onCancel)));
      const dialog = await openConfirm();

      await DISMISSALS[dismissal]();
      expect(onCancel).not.toHaveBeenCalled();
      expect(dialog.isConnected && dialog.hasAttribute("data-open")).toBe(true);

      rerender(withLocale("en-US", DIALOGS[mode](false, onCancel)));
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => {
        expect(page.getByRole("alertdialog").query()).toBeNull();
      });
    }
  );

  // Presses Escape in the commit that sets the action pending, after Content's layout effects and
  // before any passive effect: the earliest moment a user could press it on the pending button.
  function EscapeInPendingCommit({ isPerformingAction }: { isPerformingAction: boolean }) {
    useLayoutEffect(() => {
      if (isPerformingAction) {
        (document.activeElement ?? document.body).dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
        );
      }
    }, [isPerformingAction]);
    return null;
  }

  it("ignores an Escape pressed in the commit that starts its action", async () => {
    const onOpenChange = vi.fn();
    const dialog = (isPerformingAction: boolean) =>
      withLocale(
        "en-US",
        <AlertDialog.Root onOpenChange={onOpenChange}>
          <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
          <AlertDialog.Content title={TITLE} actionLabel={ACTION} isPerformingAction={isPerformingAction}>
            {BODY}
          </AlertDialog.Content>
          <EscapeInPendingCommit isPerformingAction={isPerformingAction} />
        </AlertDialog.Root>
      );
    const { rerender } = renderThemed(dialog(false));
    const popup = await openConfirm();
    onOpenChange.mockClear();

    rerender(dialog(true));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(popup.isConnected && popup.hasAttribute("data-open")).toBe(true);
  });

  it("closes from actionsRef while its action runs", async () => {
    const actionsRef = createRef<AlertDialogActions>();
    renderThemed(
      withLocale(
        "en-US",
        <AlertDialog.Root actionsRef={actionsRef}>
          <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
          <AlertDialog.Content title={TITLE} actionLabel={ACTION} isPerformingAction>
            {BODY}
          </AlertDialog.Content>
        </AlertDialog.Root>
      )
    );
    await openConfirm();
    actionsRef.current?.close();
    await vi.waitFor(() => {
      expect(page.getByRole("alertdialog").query()).toBeNull();
    });
  });

  // The Form page's confirm-before-submit pattern: Enter in a field submits, and the submit opens
  // the dialog while the key is still down.
  function SubmitThenConfirm({
    variant,
    onAction,
    onCancel,
    onKeyDownCapture,
  }: {
    variant: "destructive" | "neutral";
    onAction: () => void;
    onCancel: () => void;
    onKeyDownCapture: AlertDialogContentProps["onKeyDownCapture"];
  }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Form
          onFormSubmit={() => {
            setOpen(true);
          }}>
          <TextField label="Amount" name="amount" />
          <button type="submit">Send</button>
        </Form>
        <AlertDialog.Root open={open} onOpenChange={setOpen}>
          <AlertDialog.Content
            variant={variant}
            title={TITLE}
            actionLabel={ACTION}
            onAction={onAction}
            onCancel={onCancel}
            onKeyDownCapture={onKeyDownCapture}>
            {BODY}
          </AlertDialog.Content>
        </AlertDialog.Root>
      </>
    );
  }

  it.each([
    ["destructive", "Cancel"],
    ["neutral", ACTION],
  ] as const)(
    "ignores the repeats of the Enter that opened a %s dialog, and takes a fresh press on %s",
    async (variant, focused) => {
      const onAction = vi.fn();
      const onCancel = vi.fn();
      // The consumer's own capture handler on the content, which the guard must not replace. It
      // also tries to switch off Base UI's handlers, which must not switch off the guard.
      const repeatsSeen: boolean[] = [];
      renderThemed(
        withLocale(
          "en-US",
          <SubmitThenConfirm
            variant={variant}
            onAction={onAction}
            onCancel={onCancel}
            onKeyDownCapture={(event) => {
              if (event.key === "Enter") {
                repeatsSeen.push(event.repeat);
                event.preventBaseUIHandler();
              }
            }}
          />
        )
      );
      roleNamed("textbox", "Amount").focus();

      await whileKeyHeld("Enter", async (repeat) => {
        await expect.element(page.getByRole("button", { name: focused, exact: true })).toHaveFocus();
        for (let press = 0; press < 3; press += 1) {
          await repeat();
        }
      });
      expect(onAction).not.toHaveBeenCalled();
      expect(onCancel).not.toHaveBeenCalled();
      expect(roleNamed("alertdialog", TITLE).hasAttribute("data-open")).toBe(true);
      expect(repeatsSeen).toEqual([true, true, true]);

      await userEvent.keyboard("{Enter}");
      expect(variant === "destructive" ? onCancel : onAction).toHaveBeenCalledTimes(1);
    }
  );

  it("stamps the load-bearing action-type hooks on both buttons", async () => {
    renderThemed(withLocale("en-US", <ConfirmDialog />));
    await openConfirm();
    expect(
      page
        .getByRole("button", { name: ACTION, exact: true })
        .element()
        .getAttribute("data-dialog-action-type")
    ).toBe("primary");
    expect(
      page
        .getByRole("button", { name: "Cancel", exact: true })
        .element()
        .getAttribute("data-dialog-action-type")
    ).toBe("secondary");
  });
});
