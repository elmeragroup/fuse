import type { FormEvent } from "react";
import { Fragment } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import { expectFocusInsideFill, expectStateFill, focusByKeyboard } from "../../../test/forced-highlight";
import { withLocale } from "../../../test/locale-matrix";
import { withForcedColors } from "../../../test/media-emulation";
import { renderBesideSuspender } from "../../../test/suspender";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { expectVisuallyHidden } from "../../../test/visually-hidden";
import { Dialog } from "../dialog";
import { ConfirmButton } from "./confirm-button";

function buttonNamed(name: string): HTMLElement {
  const element = page.getByRole("button", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Expected an HTML button named ${name}`);
  }
  return element;
}

describe("ConfirmButton", () => {
  it.each([
    ["the pointer", () => userEvent.click(page.getByRole("button", { name: /^(Delete|Confirm delete)$/ }))],
    [
      "Enter",
      async () => {
        page
          .getByRole("button", { name: /^(Delete|Confirm delete)$/ })
          .element()
          .focus();
        await userEvent.keyboard("{Enter}");
      },
    ],
    [
      "Space",
      async () => {
        page
          .getByRole("button", { name: /^(Delete|Confirm delete)$/ })
          .element()
          .focus();
        await userEvent.keyboard(" ");
      },
    ],
  ] as const)("arms on the first press and confirms once on the second, from %s", async (_input, press) => {
    const onConfirm = vi.fn();
    renderThemed(
      <ConfirmButton onConfirm={onConfirm} armedChildren="Confirm delete">
        Delete
      </ConfirmButton>
    );

    const resting = buttonNamed("Delete");
    expect(resting.hasAttribute("data-armed")).toBe(false);

    await press();
    expect(onConfirm).not.toHaveBeenCalled();
    const armed = buttonNamed("Confirm delete");
    expect(armed.getAttribute("data-armed")).toBe("true");
    expect(armed.hasAttribute("data-armed")).toBe(true);

    await press();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const after = buttonNamed("Delete");
    expect(after.hasAttribute("data-armed")).toBe(false);
    expect(after.getAttribute("data-armed")).toBeNull();

    await press();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(buttonNamed("Confirm delete").getAttribute("data-armed")).toBe("true");
  });

  // Chrome's page translation swaps each text node for `<font>` wrappers that React does not
  // know about. Swapping the label then threw `NotFoundError` removing the old text node, or wrote
  // the new text into the detached node and left the translated label showing.
  describe("on a page that translation rewrote", () => {
    function translateLabel(button: HTMLElement) {
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
      const labels: Node[] = [];
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.parentElement?.closest("[aria-live]") === null) {
          labels.push(node);
        }
      }
      for (const label of labels) {
        const translated = document.createElement("font");
        translated.innerHTML = "<font>Oversatt</font>";
        label.parentNode?.replaceChild(translated, label);
      }
    }

    // What the button shows, without the visually hidden live region that repeats the armed label.
    function visibleLabel(button: HTMLElement) {
      return [...button.childNodes]
        .filter((node) => !(node instanceof HTMLElement && node.hasAttribute("aria-live")))
        .map((node) => node.textContent)
        .join("");
    }

    it.each([
      ["text", "Confirm delete"],
      ["an element", <strong key="armed">Confirm delete</strong>],
      ["a fragment", <Fragment key="armed">Confirm delete</Fragment>],
    ] as const)(
      "arms to %s armedChildren and disarms back to the resting label",
      async (_case, armedChildren) => {
        renderThemed(
          <ConfirmButton onConfirm={() => undefined} armedChildren={armedChildren}>
            Delete
          </ConfirmButton>
        );
        const button = buttonNamed("Delete");

        translateLabel(button);
        await userEvent.click(button);
        expect(button.isConnected).toBe(true);
        expect(button.getAttribute("data-armed")).toBe("true");
        expect(visibleLabel(button)).toBe("Confirm delete");

        translateLabel(button);
        await userEvent.keyboard("{Escape}");
        expect(button.isConnected).toBe(true);
        expect(button.hasAttribute("data-armed")).toBe(false);
        expect(visibleLabel(button)).toBe("Delete");
      }
    );
  });

  // Unit under test: the label wrapping. Oracle: the same label written as one run of text, with
  // no gap-separated piece. Button spaces its flex items with a gap, so a label
  // split into several spans, or a whitespace-only span, comes out wider.
  it.each([
    ["an interpolated label", ["Delete ", 3, " items"], "Delete 3 items"],
    [
      "a label interpolated through a fragment",
      <>
        Delete <>{3}</> items
      </>,
      "Delete 3 items",
    ],
    [
      "whitespace between two elements",
      <>
        <b>Delete</b> <b>all</b>
      </>,
      <>
        <b>Delete</b>
        <b>all</b>
      </>,
    ],
  ] as const)("lays out %s at the width of its reference", (_case, label, reference) => {
    renderThemed(
      <>
        <ConfirmButton onConfirm={() => undefined}>{label}</ConfirmButton>
        <ConfirmButton onConfirm={() => undefined}>{reference}</ConfirmButton>
      </>
    );
    const [wrapped, expected] = page.getByRole("button").elements();
    expect(wrapped?.getBoundingClientRect().width).toBe(expected?.getBoundingClientRect().width);
  });

  it.each([
    ["button", "button"],
    ["text", "textbox"],
    ["checkbox", "checkbox"],
    ["radio", "radio"],
    ["range", "slider"],
  ] as const)("arms once while Enter repeats on the %s", async (target, role) => {
    const onConfirm = vi.fn();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    renderThemed(
      <form onSubmit={onSubmit}>
        <input type={target === "button" ? "text" : target} aria-label="Name" />
        <ConfirmButton type="submit" onConfirm={onConfirm} armedChildren="Confirm delete">
          Delete
        </ConfirmButton>
      </form>
    );

    (target === "button" ? buttonNamed("Delete") : roleNamed(role, "Name")).focus();
    await userEvent.keyboard("{Enter>4}{/Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(buttonNamed("Confirm delete").getAttribute("data-armed")).toBe("true");

    await userEvent.keyboard("{Enter}");
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["once on the confirming press", {}, 1],
    ["never while visually disabled", { isVisuallyDisabled: true }, 0],
  ] as const)("submits its form %s, and never on the press that arms", async (_case, props, submits) => {
    const onConfirm = vi.fn();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    renderThemed(
      <form onSubmit={onSubmit}>
        <ConfirmButton {...props} type="submit" onConfirm={onConfirm} armedChildren="Confirm delete">
          Delete
        </ConfirmButton>
      </form>
    );

    const button = page.getByRole("button", { name: /^(Delete|Confirm delete)$/ });
    await userEvent.click(button, { force: true });
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(button, { force: true });
    expect(onConfirm).toHaveBeenCalledTimes(submits);
    expect(onSubmit).toHaveBeenCalledTimes(submits);
  });

  it("disarms on Escape without confirming, and still invokes consumer onKeyDown", async () => {
    const onConfirm = vi.fn();
    const onKeyDown = vi.fn();
    renderThemed(
      <ConfirmButton onConfirm={onConfirm} onKeyDown={onKeyDown} armedChildren="Confirm delete">
        Delete
      </ConfirmButton>
    );

    await userEvent.click(page.getByRole("button", { name: "Delete", exact: true }));
    buttonNamed("Confirm delete").focus();
    await userEvent.keyboard("{Escape}");

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onKeyDown).toHaveBeenCalled();
    expect(buttonNamed("Delete").hasAttribute("data-armed")).toBe(false);
  });

  // React renders the disabled button and discards that render, which must not reach the Escape.
  it("disarms on Escape, and does not confirm on the next press, while a transition that disables it is pending", async () => {
    const onConfirm = vi.fn();
    const { startPendingTransition } = renderBesideSuspender((disabled) => (
      <ConfirmButton onConfirm={onConfirm} disabled={disabled} armedChildren="Confirm delete">
        Delete
      </ConfirmButton>
    ));
    const button = buttonNamed("Delete");
    await userEvent.click(button);
    await startPendingTransition();
    expect(button.getAttribute("data-armed")).toBe("true");

    await userEvent.keyboard("{Escape}");
    await userEvent.click(button);

    expect(onConfirm).not.toHaveBeenCalled();
    // The press armed it afresh, so the next one confirms.
    await userEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disarms on the first Escape inside a Dialog and closes the Dialog on the second", async () => {
    const onConfirm = vi.fn();
    renderThemed(
      withLocale(
        "en-US",
        <Dialog.Root>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Remove meter</Dialog.Title>
            <ConfirmButton onConfirm={onConfirm} armedChildren="Confirm remove">
              Remove
            </ConfirmButton>
          </Dialog.Content>
        </Dialog.Root>
      )
    );

    // The open modal marks the trigger inert, so keep it to read its open state later.
    const trigger = roleNamed("button", "Open");
    await userEvent.click(trigger);
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();

    await userEvent.click(roleNamed("button", "Remove"));
    expect(roleNamed("button", "Confirm remove").getAttribute("data-armed")).toBe("true");

    await userEvent.keyboard("{Escape}");
    expect(roleNamed("button", "Remove").hasAttribute("data-armed")).toBe(false);
    expect(page.getByRole("dialog").query()).not.toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(onConfirm).not.toHaveBeenCalled();

    await userEvent.keyboard("{Escape}");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await expect.poll(() => page.getByRole("dialog").query()).toBeNull();
  });

  it.each([
    ["disabled", { disabled: true }, null, true],
    // Pending keeps the button focusable, so it is blocked through aria-disabled instead.
    ["isPending", { isPending: true }, "true", false],
  ] as const)(
    "disarms when %s turns on while armed, and is resting, not confirming, once it clears",
    async (_prop, inert, dataPending, nativelyDisabled) => {
      const onConfirm = vi.fn();

      function Fixture({ inert: inertProps }: { inert?: { disabled?: boolean; isPending?: boolean } }) {
        return (
          <ConfirmButton {...inertProps} onConfirm={onConfirm} armedChildren="Confirm delete">
            Delete
          </ConfirmButton>
        );
      }

      const { rerender } = renderThemed(<Fixture />);
      await userEvent.click(page.getByRole("button", { name: "Delete", exact: true }));
      expect(buttonNamed("Confirm delete").getAttribute("data-armed")).toBe("true");

      rerender(<Fixture inert={inert} />);
      const blocked = buttonNamed("Delete");
      expect(blocked.hasAttribute("disabled")).toBe(nativelyDisabled);
      expect(blocked.getAttribute("aria-disabled")).toBe(nativelyDisabled ? null : "true");
      expect(blocked.getAttribute("data-pending")).toBe(dataPending);
      expect(blocked.hasAttribute("data-armed")).toBe(false);

      rerender(<Fixture />);
      const reenabled = buttonNamed("Delete");
      expect(reenabled).toBeEnabled();
      expect(reenabled.hasAttribute("data-armed")).toBe(false);

      await userEvent.click(page.getByRole("button", { name: "Delete", exact: true }));
      expect(onConfirm).not.toHaveBeenCalled();
      expect(buttonNamed("Confirm delete").getAttribute("data-armed")).toBe("true");
    }
  );

  it("never arms or confirms while isVisuallyDisabled, though presses still land", async () => {
    const onConfirm = vi.fn();
    renderThemed(
      <ConfirmButton isVisuallyDisabled onConfirm={onConfirm} armedChildren="Confirm delete">
        Delete
      </ConfirmButton>
    );

    // Playwright refuses to click aria-disabled targets, so the test forces the pointer presses.
    const button = page.getByRole("button", { name: "Delete", exact: true });
    await userEvent.click(button, { force: true });
    await userEvent.click(button, { force: true });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(buttonNamed("Delete").hasAttribute("data-armed")).toBe(false);

    buttonNamed("Delete").focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Enter}");

    expect(onConfirm).not.toHaveBeenCalled();
    const resting = buttonNamed("Delete");
    expect(resting.hasAttribute("disabled")).toBe(false);
    expect(resting.getAttribute("aria-disabled")).toBe("true");
    expect(resting.hasAttribute("data-armed")).toBe(false);
  });
});

function liveRegion(button: HTMLElement): HTMLElement {
  const live = button.querySelector("[aria-live='polite']");
  if (!(live instanceof HTMLElement)) {
    throw new Error("Expected an aria-live polite announcement");
  }
  return live;
}

describe("ConfirmButton", () => {
  // The announcement chain: armedAriaLabel, then a string armedChildren, then the resting aria-label.
  it.each([
    [
      "armedAriaLabel over string armedChildren and the resting aria-label",
      "Really delete",
      "Confirm delete",
      "Really delete",
    ],
    ["string armedChildren over the resting aria-label", undefined, "Confirm delete", "Confirm delete"],
    [
      "the resting aria-label when armedChildren is not a string",
      undefined,
      <span key="confirm">Confirm</span>,
      "Delete row",
    ],
  ] as const)("announces %s", async (_case, armedAriaLabel, armedChildren, announced) => {
    renderThemed(
      <ConfirmButton
        onConfirm={() => undefined}
        armedAriaLabel={armedAriaLabel}
        armedChildren={armedChildren}
        aria-label="Delete row">
        Delete
      </ConfirmButton>
    );

    await userEvent.click(page.getByRole("button", { name: "Delete row", exact: true }));
    const armed = buttonNamed(announced);
    expect(armed.getAttribute("aria-label")).toBe(announced);
    expect(armed.textContent).toContain("Confirm");
    const live = liveRegion(armed);
    expectVisuallyHidden(live, "announcement");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toBe(announced);

    await userEvent.keyboard("{Escape}");
    const restored = buttonNamed("Delete row");
    expect(restored.getAttribute("aria-label")).toBe("Delete row");
    expect(restored.querySelector("[aria-live='polite']")).toBeNull();
  });
});

// A button disarms when it loses focus, so the armed one keeps focus in each case: the mouse focus
// of the press that armed it, which draws no outline, or keyboard focus.
describe("armed face in forced-colors mode", () => {
  /** Two buttons with the same label and no `armedChildren`, so arming changes only the face. */
  function renderPair(variant: "destructive" | "success") {
    renderThemed(
      <div style={{ padding: 8, display: "flex", gap: 16 }}>
        <ConfirmButton variant={variant} onConfirm={() => undefined} data-testid="first">
          Delete
        </ConfirmButton>
        <ConfirmButton variant={variant} onConfirm={() => undefined} data-testid="second">
          Delete
        </ConfirmButton>
      </div>
    );
    const [first, second] = ["first", "second"].map((id) => page.getByTestId(id).element());
    if (!(first instanceof HTMLElement && second instanceof HTMLElement)) {
      throw new Error("expected two buttons");
    }
    return { first, second };
  }

  it.each(["destructive", "success"] as const)(
    "fills an armed %s button, apart from a resting one",
    async (variant) => {
      await withForcedColors("active", async () => {
        const { first, second } = renderPair(variant);
        await userEvent.click(first);
        expect(first.getAttribute("data-armed")).toBe("true");
        await expectStateFill(first, second, "armed");
      });
    }
  );

  it.each(["destructive", "success"] as const)(
    "keeps an armed %s button's fill under keyboard focus and outlines it inside its fill",
    async (variant) => {
      await withForcedColors("active", async () => {
        const { first, second } = renderPair(variant);
        first.focus();
        await userEvent.keyboard("{Enter}");
        expect(first.getAttribute("data-armed")).toBe("true");
        await focusByKeyboard(first);
        await expectFocusInsideFill(first, "focused armed");
        await expectStateFill(first, second, "focused armed");
      });
    }
  );
});
