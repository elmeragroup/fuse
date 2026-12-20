import { beforeAll, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import { pixelsAt } from "../../../test/screenshot-pixels";
import { consumerCss } from "../../../test/tailwind-consumer-build";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { Button } from "../button/button";
import { AspectRatio } from "./aspect-ratio";

describe("AspectRatio", () => {
  beforeAll(async () => {
    // A Tailwind-source consumer's own utility. It goes first in the head, so where it ties with a
    // shipped ratio class the shipped rule wins. The consumer's ratio applies only once the element
    // drops its ratio class.
    const style = document.createElement("style");
    style.textContent = await consumerCss('@import "tailwindcss/utilities.css" source(none);', [
      "aspect-[7/5]",
    ]);
    document.head.prepend(style);
  });

  it("keeps 16:9 when the host redefines Tailwind's --aspect-video", () => {
    renderThemed(
      <div style={{ width: "240px", "--aspect-video": "4 / 3" }}>
        <AspectRatio ratio="16:9" role="group" aria-label="Video" />
      </div>
    );
    const frame = roleNamed("group", "Video");
    expect(getComputedStyle(frame).aspectRatio).toBe("16 / 9");
    const box = frame.getBoundingClientRect();
    expect(box.height).toBeCloseTo((box.width * 9) / 16, 5);
  });
});

// Oracle: the ratio. A 200px frame at 16:9 is 112.5px tall, and a 400px frame is 225px. A child
// taller than the frame must not stretch it or paint over the element after it, and a flex column
// short of room must not shrink the frame below its ratio.
describe("AspectRatio content", () => {
  beforeAll(async () => {
    // A Tailwind-source consumer's own `object-contain`, which the shipped sheet does not carry.
    const style = document.createElement("style");
    style.textContent = await consumerCss('@import "tailwindcss/utilities.css" source(none);', [
      "object-contain",
    ]);
    document.head.prepend(style);
  });

  it("keeps 16:9 and its own box when its child is taller than the frame", () => {
    renderThemed(
      <div style={{ width: 200 }}>
        <AspectRatio ratio="16:9" role="group" aria-label="Frame">
          <p>
            We could not read your meter this month, so this invoice uses an estimate of your use from the
            same month last year, adjusted for the weather in your area. Read the meter and send us the
            reading, and the next invoice settles the difference.
          </p>
        </AspectRatio>
        <div role="group" aria-label="Next" style={{ height: 50 }} />
      </div>
    );
    const frame = roleNamed("group", "Frame").getBoundingClientRect();
    const next = roleNamed("group", "Next").getBoundingClientRect();
    const hit = document.elementFromPoint(next.left + 5, next.top + 5);
    expect([frame.height, hit?.getAttribute("aria-label")]).toEqual([112.5, "Next"]);
  });

  it("keeps 400 by 225 in a fixed-height flex column with too little room", () => {
    renderThemed(
      <div style={{ display: "flex", flexDirection: "column", height: 300, width: 400 }}>
        <AspectRatio ratio="16:9" role="group" aria-label="Frame" style={{ width: 400 }}>
          <div className="size-full" />
        </AspectRatio>
        <div style={{ height: 200 }} />
      </div>
    );
    const frame = roleNamed("group", "Frame").getBoundingClientRect();
    expect([frame.width, frame.height]).toEqual([400, 225]);
  });

  // Oracle: the ring itself. Focus paints it outside the Button's box, so on each side some pixel
  // within 5px of the frame's edge changes color when the Button that fills the frame takes focus.
  it("shows the whole focus ring of a Button that fills the frame", async () => {
    renderThemed(
      <div role="group" aria-label="Pad" style={{ padding: 8, width: 200 }}>
        <AspectRatio ratio="16:9" role="group" aria-label="Frame">
          <Button className="size-full">Open</Button>
        </AspectRatio>
      </div>
    );
    const pad = roleNamed("group", "Pad");
    const outer = pad.getBoundingClientRect();
    const frame = roleNamed("group", "Frame").getBoundingClientRect();
    const left = frame.left - outer.left;
    const right = frame.right - outer.left;
    const top = frame.top - outer.top;
    const bottom = frame.bottom - outer.top;
    const middleX = (left + right) / 2;
    const middleY = (top + bottom) / 2;
    const offsets = [1, 2, 3, 4, 5];
    const sides = {
      start: offsets.map((d) => [left - d, middleY] as const),
      end: offsets.map((d) => [right + d - 1, middleY] as const),
      top: offsets.map((d) => [middleX, top - d] as const),
      bottom: offsets.map((d) => [middleX, bottom + d - 1] as const),
    };
    const points = Object.values(sides).flat();
    const before = await pixelsAt(pad, points);
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("button", { name: "Open" })).toHaveFocus();
    const after = await pixelsAt(pad, points);
    const changed = Object.fromEntries(
      Object.keys(sides).map((side, index) => [
        side,
        offsets.some((_, d) => {
          const at = index * offsets.length + d;
          return after[at]?.join() !== before[at]?.join();
        }),
      ])
    );
    expect(changed).toEqual({ start: true, end: true, top: true, bottom: true });
  });

  // Oracle: the image's own 1:1 shape. Capped at the frame's 112.5px, a 200px wide square image
  // keeps its shape by covering its box, cropped, and a consumer's `object-contain` replaces that.
  it.each([
    { fit: undefined, expected: "cover" },
    { fit: "object-contain", expected: "contain" },
  ])(
    "draws a w-full square image taller than the frame with object-fit $expected",
    async ({ fit, expected }) => {
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 400;
      renderThemed(
        <div style={{ width: 200 }}>
          <AspectRatio ratio="16:9">
            <img alt="Meter" src={canvas.toDataURL()} className={fit ? `w-full ${fit}` : "w-full"} />
          </AspectRatio>
        </div>
      );
      const image = page.getByRole("img", { name: "Meter" });
      await expect
        .poll(() => {
          const element = image.element();
          return element instanceof HTMLImageElement ? element.naturalWidth : 0;
        })
        .toBe(400);
      const box = image.element().getBoundingClientRect();
      expect([box.width, box.height, getComputedStyle(image.element()).objectFit]).toEqual([
        200,
        112.5,
        expected,
      ]);
    }
  );
});
