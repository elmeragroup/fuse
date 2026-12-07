import { expect, it, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";

import { Dialog } from "@elmeragroup/fuse/dialog";
import { ThemeScope } from "@elmeragroup/fuse/theme";

import { render } from "../../../../packages/fuse/test/browser-render";
import { withLocale } from "../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../packages/fuse/test/theme-fixtures";
import "../../src/standalone.css";
import "../browser-commands";
import { stampDocumentPerTest } from "../document-stamp";
import { mountDialog } from "../fixtures/effect/dialogs";
import { mountSwitch, SWITCH_DEFAULTS } from "../fixtures/effect/form-controls";
import { renderDialogOracle } from "../fixtures/react/dialogs";
import { renderSwitchOracle } from "../fixtures/react/form-controls";

// The known misses record what Fuse for Effect UI does where it differs from React Fuse, and gate nothing,
// so a kit or adapter update that closes a miss changes the record and fails no check. Each run
// writes `.artifacts/misses-<browser>.md`.

stampDocumentPerTest();

const SWITCH = SWITCH_DEFAULTS;

function trackIn(host: Element): HTMLElement {
  const track = host.querySelector('[data-slot="switch"]');
  if (!(track instanceof HTMLElement)) throw new Error("Expected a switch track");
  return track;
}

function formIn(host: Element): HTMLFormElement {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the fixture's form");
  return form;
}

/** Whether `requestSubmit` gets as far as the submit event, which an invalid form never fires. */
function submits(form: HTMLFormElement): boolean {
  let fired = false;
  const listener = (event: SubmitEvent): void => {
    fired = true;
    event.preventDefault();
  };
  form.addEventListener("submit", listener);
  form.requestSubmit();
  form.removeEventListener("submit", listener);
  return fired;
}

async function forwardHookBeforeThePart(): Promise<string> {
  const { host: merged } = mountSwitch({
    ...SWITCH,
    label: "Merged",
    rootClass: { value: "h-7", at: "before" },
  });
  const { host: replaced } = mountSwitch({
    ...SWITCH,
    label: "Replaced",
    rootClass: { value: "h-7", at: "forward-before" },
  });
  await vi.waitFor(() => {
    trackIn(merged);
    trackIn(replaced);
  });
  const face = (track: HTMLElement): string =>
    `class "${track.className}", border-top-width ${getComputedStyle(track).borderTopWidth}`;
  return [
    "## A consumer's own `forward` hook set before the part",
    "",
    "The fixture writes `h-7` once by chaining `.class` before the part, and once from a `forward` hook it registers before the part.",
    "",
    `- Chained before the part: ${face(trackIn(merged))}`,
    `- Written by the hook: ${face(trackIn(replaced))}`,
    "",
  ].join("\n");
}

async function requiredAndUnchecked(): Promise<string> {
  const { host: oracle } = renderSwitchOracle({ ...SWITCH, required: true });
  const { host: adapter } = mountSwitch({ ...SWITCH, required: true });
  await vi.waitFor(() => {
    trackIn(adapter);
  });
  const row = (name: string, host: Element): string => {
    const form = formIn(host);
    return `- ${name}: \`checkValidity()\` ${String(form.checkValidity())}, submit event fired: ${submits(form) ? "yes" : "no"}, \`aria-required\` ${trackIn(host).getAttribute("aria-required") ?? "absent"}`;
  };
  return [
    "## An unchecked `required` switch in a form",
    "",
    "The kit sets `aria-required` and `data-required` and leaves validation to the application; Base UI's hidden input is `required`.",
    "",
    row("React Fuse", oracle),
    row("Fuse for Effect UI", adapter),
    "",
  ].join("\n");
}

/**
 * Draws a dialog inside the form `draw` returns, adds a Save submit button to that form, opens the
 * dialog, puts a `note` field in the popup, then reads the form's data and presses Enter in the field.
 */
async function dialogInForm(
  name: string,
  draw: () => { readonly form: HTMLFormElement; readonly dispose: () => Promise<void> | void }
): Promise<string> {
  const { form, dispose } = draw();
  const save = document.createElement("button");
  save.textContent = "Save";
  form.append(save);
  let submits = 0;
  form.addEventListener("submit", (event) => {
    submits += 1;
    event.preventDefault();
  });
  await userEvent.click(page.getByRole("button", { name: "Open terms" }));
  await expect.element(page.getByRole("dialog")).toBeInTheDocument();
  const field = document.createElement("input");
  field.name = "note";
  field.value = "inside the dialog";
  page.getByRole("dialog").element().append(field);
  const data = [...new FormData(form).keys()];
  submits = 0;
  field.focus();
  await userEvent.keyboard("{Enter}");
  await dispose();
  return `- ${name}: the outer form's data holds ${data.length === 0 ? "nothing" : data.map((key) => `\`${key}\``).join(", ")}; Enter in the dialog's field fired the outer form's submit: ${submits > 0 ? "yes" : "no"}`;
}

function emptyForm(): HTMLFormElement {
  const form = document.createElement("form");
  document.body.append(form);
  return form;
}

async function dialogInsideAForm(): Promise<string> {
  const options = { open: false, locale: "en-US", closeLabel: null, popupClass: null } as const;
  const scopeAroundForm = await dialogInForm("React Fuse, its ThemeScope around the form", () => {
    const { host, unmount } = render(
      <ThemeScope theme={fkasPrivate}>
        {withLocale(
          "en-US",
          <form>
            <Dialog.Root>
              <Dialog.Trigger>Open terms</Dialog.Trigger>
              <Dialog.Content>
                <Dialog.Title>Contract terms</Dialog.Title>
              </Dialog.Content>
            </Dialog.Root>
          </form>
        )}
      </ThemeScope>
    );
    return { form: formIn(host), dispose: unmount };
  });
  const formAroundScope = await dialogInForm("React Fuse, the form around its ThemeScope", () => {
    const form = emptyForm();
    const { host, unmount } = renderDialogOracle(options);
    form.append(host);
    return {
      form,
      dispose: () => {
        unmount();
        form.remove();
      },
    };
  });
  const adapter = await dialogInForm("Fuse for Effect UI", () => {
    const form = emptyForm();
    const { stop } = mountDialog(options, form);
    return {
      form,
      dispose: async () => {
        await stop();
        form.remove();
      },
    };
  });
  return [
    "## A dialog drawn inside a form",
    "",
    "The kit's portal is a popover, which shows in the top layer but stays where the dialog is drawn. React Fuse's portal moves the popup to the end of its ThemeScope, so the popup leaves a form inside that scope and stays in a form around it.",
    "",
    scopeAroundForm,
    formAroundScope,
    adapter,
    "",
  ].join("\n");
}

it("records the known misses against React Fuse", async () => {
  const sections = [
    // First, while no earlier section's switch can cover the trigger.
    await dialogInsideAForm(),
    await forwardHookBeforeThePart(),
    await requiredAndUnchecked(),
  ];
  await commands.writeArtifact(
    `misses-${server.browser}.md`,
    [`# Known misses in ${server.browser}`, "", ...sections].join("\n")
  );
});
