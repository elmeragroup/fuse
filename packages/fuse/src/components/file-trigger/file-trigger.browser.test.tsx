import { createRef, Fragment } from "react";
import type { ReactElement } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { FileRejection } from "@elmeragroup/fuse-core/dom/file-upload/split-files";
import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { assertFocusRingAtBothDensities } from "../../../test/assert-focus-ring";
import { described, fileInput, paste, pdf, pick, png, stubPicker, txt } from "../../../test/file-picks";
import { fkasBranded } from "../../../test/theme-fixtures";
import { formNamed, renderThemed, roleNamed, stampDensity } from "../../../test/themed-browser-render";
import { Paperclip } from "../../icons/generated/paperclip";
import { ThemeScope } from "../../theme/theme-scope";
import { ButtonGroup } from "../button-group";
import { Button } from "../button/button";
import { FileTrigger } from "./file-trigger";
import type { FileTriggerProps } from "./file-trigger";

function svgPaths(root: ParentNode): string {
  return [...root.querySelectorAll("svg path")].map((path) => path.getAttribute("d") ?? "").join("|");
}

/** The edges a ButtonGroup joins: each corner's radius and the leading border. */
function joinedEdges(element: HTMLElement) {
  const style = getComputedStyle(element);
  return {
    topLeft: style.borderTopLeftRadius,
    bottomLeft: style.borderBottomLeftRadius,
    topRight: style.borderTopRightRadius,
    bottomRight: style.borderBottomRightRadius,
    borderLeft: style.borderLeftWidth,
  };
}

/**
 * Renders a FileTrigger with `props`, picks `files` once, and returns what each callback received:
 * the selected names per `onSelect` call and the rejections per `onReject` call.
 */
function pickWith(props: Omit<FileTriggerProps, "onSelect" | "onReject">, files: readonly File[]) {
  const onSelect = vi.fn<(files: File[]) => void>();
  const onReject = vi.fn<(rejections: FileRejection[]) => void>();
  const { host } = renderThemed(
    <FileTrigger {...props} onSelect={onSelect} onReject={onReject}>
      Attach files
    </FileTrigger>
  );
  pick(fileInput(host), files);
  return {
    selected: onSelect.mock.calls.map(([picked]) => picked.map((file) => file.name)),
    rejected: onReject.mock.calls.map(([rejections]) => rejections.map(described)),
  };
}

describe("FileTrigger", () => {
  it("is a button named by its children that opens the picker on click, Enter and Space, without submitting a form", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { host } = renderThemed(
      <form aria-label="Upload form">
        <FileTrigger>Attach files</FileTrigger>
      </form>
    );
    formNamed("Upload form").addEventListener("submit", onSubmit);
    const click = stubPicker(host);

    await userEvent.click(page.getByRole("button", { name: "Attach files", exact: true }));
    expect(click).toHaveBeenCalledTimes(1);

    roleNamed("button", "Attach files").focus();
    await userEvent.keyboard("{Enter}");
    expect(click).toHaveBeenCalledTimes(2);
    await userEvent.keyboard(" ");
    expect(click).toHaveBeenCalledTimes(3);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("gives onSelect a fresh array of the picked Files for each pick, which the next pick leaves intact", () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(
      <FileTrigger multiple onSelect={onSelect}>
        Attach files
      </FileTrigger>
    );
    const input = fileInput(host);
    const first = [png("a.png"), png("b.png")];
    pick(input, first);
    pick(input, [png("c.png")]);

    const [firstPick, secondPick] = onSelect.mock.calls.map(([files]) => files);
    expect(firstPick).toEqual(first);
    expect(firstPick?.[0]).toBe(first[0]);
    expect(secondPick?.map((file) => file.name)).toEqual(["c.png"]);
    expect(secondPick).not.toBe(firstPick);
  });

  it.each([
    {
      rule: "selects the files that pass accept and rejects the rest with reason type",
      props: { accept: "image/*, .pdf", multiple: true },
      files: [png("a.png"), txt("notes.txt"), pdf("b.pdf")],
      selected: [["a.png", "b.pdf"]],
      rejected: [[["type", "notes.txt"]]],
    },
    {
      rule: "rejects every file with reason count when a single-file trigger receives several",
      props: {},
      files: [png("a.png"), png("b.png")],
      selected: [],
      rejected: [
        [
          ["count", "a.png"],
          ["count", "b.png"],
        ],
      ],
    },
    {
      rule: "checks accept before the count, so a single-file trigger selects the one file of a mixed pick that passes",
      props: { accept: "image/*" },
      files: [png("a.png"), txt("notes.txt")],
      selected: [["a.png"]],
      rejected: [[["type", "notes.txt"]]],
    },
  ])("$rule", ({ props, files, selected, rejected }) => {
    expect(pickWith(props, files)).toEqual({ selected, rejected });
  });

  it("leaves a paste alone while its button has focus, as only FileUpload takes pastes", () => {
    renderThemed(<FileTrigger>Attach file</FileTrigger>);
    roleNamed("button", "Attach file").focus();
    const event = paste(document.body, [png("a.png")]);
    // FileUpload cancels a paste it takes before it reads the files, so an uncanceled paste was
    // never taken.
    expect(event.defaultPrevented).toBe(false);
  });

  it("writes accept, multiple, capture and webkitdirectory on the hidden input", () => {
    const { host } = renderThemed(
      <FileTrigger accept="image/*,.pdf" multiple directory capture="environment">
        Attach files
      </FileTrigger>
    );
    const input = fileInput(host);
    expect(input.accept).toBe("image/*,.pdf");
    expect(input.multiple).toBe(true);
    expect(input.getAttribute("capture")).toBe("environment");
    expect(input.webkitdirectory).toBe(true);
    expect(input.hasAttribute("name")).toBe(false);
  });

  it("disables the button, opens no picker and selects nothing while disabled", async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    const { host } = renderThemed(
      <FileTrigger disabled onSelect={onSelect}>
        Attach files
      </FileTrigger>
    );
    const click = stubPicker(host);
    await expect.element(page.getByRole("button", { name: "Attach files", exact: true })).toBeDisabled();
    await userEvent.click(roleNamed("button", "Attach files"), { force: true });
    expect(click).not.toHaveBeenCalled();

    pick(fileInput(host), [png("a.png")]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each(["first", "middle", "last"] as const)(
    "joins a ButtonGroup as a grouped Button does when it is the %s child",
    (position) => {
      /** Three grouped outline Buttons, with `target` in place of the one at `position`. */
      const group = (label: string, target: ReactElement) => (
        <ButtonGroup.Root aria-label={label}>
          {(["first", "middle", "last"] as const).map((slot) =>
            slot === position ? (
              <Fragment key={slot}>{target}</Fragment>
            ) : (
              <Button key={slot} variant="outline">
                {`${label} ${slot}`}
              </Button>
            )
          )}
        </ButtonGroup.Root>
      );
      // The branded theme rounds buttons, so a corner the group joins differs from one it keeps.
      renderThemed(
        <ThemeScope theme={fkasBranded}>
          {group(
            "With FileTrigger",
            <FileTrigger variant="outline" size="default">
              Attach
            </FileTrigger>
          )}
          {group("With Button", <Button variant="outline">Plain</Button>)}
        </ThemeScope>
      );
      const expected = joinedEdges(roleNamed("button", "Plain"));
      // The oracle is a real join: the plain Button's joined side is square, its outer side round.
      const joined = position === "first" ? expected.topRight : expected.topLeft;
      const outer = position === "first" ? expected.topLeft : expected.topRight;
      expect(joined).toBe("0px");
      if (position !== "middle") {
        expect(parseFloat(outer)).toBeGreaterThan(0);
      }
      expect(joinedEdges(roleNamed("button", "Attach"))).toEqual(expected);
    }
  );

  it.each(["xs", "sm", "default", "lg"] as const)(
    "spaces its icon and pads its icon side as a leading-icon Button at size %s, at both densities",
    (size) => {
      renderThemed(
        <>
          <FileTrigger size={size}>Attach</FileTrigger>
          <Button size={size}>
            <Paperclip data-icon="inline-start" aria-hidden />
            Plain
          </Button>
        </>
      );
      /** The box metrics a leading icon sets on a label Button. */
      const iconBox = (name: string) => {
        const style = getComputedStyle(roleNamed("button", name));
        return { gap: style.columnGap, start: style.paddingLeft, end: style.paddingRight };
      };
      for (const density of DENSITIES) {
        stampDensity(density);
        // Unit under test: FileTrigger's button. Oracle: a Button with a marked leading icon.
        const expected = iconBox("Plain");
        // The oracle has the marker, so its icon side is tighter than its label side.
        expect(Number.parseFloat(expected.start), density).toBeLessThan(Number.parseFloat(expected.end));
        expect(iconBox("Attach"), density).toEqual(expected);
      }
    }
  );

  it("forwards ref to the visible button, which carries its own data-slot", () => {
    const ref = createRef<HTMLButtonElement>();
    renderThemed(<FileTrigger ref={ref}>Attach files</FileTrigger>);
    const button = roleNamed("button", "Attach files");
    expect(ref.current).toBe(button);
    expect(button.dataset.slot).toBe("file-trigger");
  });

  // Oracle: the `wrap` JSDoc, which gives the trigger `wrap` on `Button`, so the trigger writes its
  // `data-wrap`.
  it("passes wrap to its Button", () => {
    renderThemed(<FileTrigger wrap>Attach files</FileTrigger>);
    const button = roleNamed("button", "Attach files");
    expect(button.hasAttribute("data-wrap")).toBe(true);
  });

  it("selects a distinct decorative icon per mode, and omits the icon when withIcon is false", () => {
    renderThemed(
      <>
        <FileTrigger>Attach file</FileTrigger>
        <FileTrigger capture="user">Take photo</FileTrigger>
        <FileTrigger directory>Choose folder</FileTrigger>
        <FileTrigger withIcon={false}>No icon</FileTrigger>
      </>
    );

    const attach = roleNamed("button", "Attach file");
    const photo = roleNamed("button", "Take photo");
    const folder = roleNamed("button", "Choose folder");
    const none = roleNamed("button", "No icon");

    for (const button of [attach, photo, folder]) {
      expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(none.querySelector("svg")).toBeNull();

    const paperclip = svgPaths(attach);
    const camera = svgPaths(photo);
    const directory = svgPaths(folder);
    expect(paperclip.length).toBeGreaterThan(0);
    expect(camera).not.toBe(paperclip);
    expect(directory).not.toBe(paperclip);
    expect(directory).not.toBe(camera);
  });

  it("paints the shared ring on keyboard focus-visible and not on mouse, at both densities", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <FileTrigger>Attach files</FileTrigger>
      </>
    );

    await assertFocusRingAtBothDensities(roleNamed("button", "Before"), roleNamed("button", "Attach files"));
  });
});
