import { createRef } from "react";
import type { ReactNode } from "react";

import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { withLocale } from "../../../test/locale-matrix";
import { withForcedColors } from "../../../test/media-emulation";
import { differsFromCanvas, middleOf, pixelsAt } from "../../../test/screenshot-pixels";
import { toSrgb } from "../../../test/surface-paint";
import { headingNamed, px, renderThemed } from "../../../test/themed-browser-render";
import {
  ADDRESS,
  DOT_SQUARE_AND_CORE,
  EVENTS,
  LAYOUT_UNIT,
  Step,
  TOLERANCE,
  box,
  centerX,
  centerY,
  contentOf,
  expectNear,
  expectRail,
  expectTextInside,
  firstLine,
  indicatorOf,
  itemsIn,
  itemsOf,
  leadOf,
  listRoot,
  markOf,
  oppositeOf,
  paintsOf,
  railOf,
  renamedSlot,
  renderContents,
  renderEvents,
  required,
  shownGlyphs,
  themeColor,
  titleOf,
} from "../../../test/timeline-browser-fixtures";
import type { StepProps } from "../../../test/timeline-browser-fixtures";
import { expectVisuallyHidden } from "../../../test/visually-hidden";
import { wordLineCount } from "../../../test/word-lines";
import { Avatar } from "../avatar";
import { Loader } from "../loader/loader";
import { ScrollArea } from "../scroll-area";
import { Timeline } from "./timeline";

describe("Timeline", () => {
  it("renders one list of listitems with heading and text content, hiding each rail", () => {
    renderEvents({});
    const root = listRoot();
    expect(page.getByRole("list").elements()).toHaveLength(1);
    expect(root.tagName).toBe("OL");
    expect(root.getAttribute("role")).toBe("list");
    // No Item draws a list marker.
    for (const item of itemsOf(root)) expect(getComputedStyle(item).display).not.toBe("list-item");
    expect(page.getByRole("listitem").elements()).toHaveLength(3);
    expect(headingNamed("Order placed", 3)).toBeDefined();
    expect(page.getByText("Confirmed at checkout.").element()).toBeDefined();
    for (const item of itemsOf(root)) {
      const { rail, indicator } = railOf(item);
      expect(rail.getAttribute("aria-hidden")).toBe("true");
      expect(indicator?.tagName).toBe("DIV");
    }
    // A list does not indent itself: the first rail starts at the list's start edge.
    const [first] = itemsIn(0, 0);
    expectNear(box(railOf(first).rail).left, box(root).left, "rail at the list start");
  });

  it("announces each status through hidden text or aria-current, and lets statusLabel and a defined aria-current replace them", () => {
    // Each title is unique, so it keys its Step.
    const steps: readonly (readonly [title: string, props: StepProps])[] = [
      ["Placed", { status: "complete", opposite: "3 March 2024" }],
      ["Picked", { status: "current" }],
      ["Shipped", { status: "upcoming" }],
      ["Failed", { status: "error" }],
      ["Invoiced", {}],
      ["Delivered", { status: "complete", statusLabel: "Delivered on time" }],
      ["Returned", { status: "error", statusLabel: "" }],
      ["Packed", { status: "current", statusLabel: "In progress" }],
      ["Today", { status: "current", "aria-current": "date" }],
      ["Forwarded", { status: "current", "aria-current": undefined }],
      ["Opted out", { status: "current", "aria-current": false }],
    ];
    renderThemed(
      withLocale(
        "nb-NO",
        <Timeline.Root>
          {steps.map(([title, props]) => (
            <Step key={title} {...props}>
              <Timeline.Title>{title}</Timeline.Title>
            </Step>
          ))}
        </Timeline.Root>
      )
    );
    // `statusLabel` replaces the locale text, an empty one renders none, and a defined
    // `aria-current` wins while a forwarded `undefined` keeps the automatic `"step"`.
    const labeled = itemsIn(0, 5, 6, 7, 8, 9, 10);
    const texts = labeled.map((item) => item.textContent).join(" | ");
    expect(texts).toBe(
      "Delivered on time Delivered | Returned | In progress Packed | Today | Forwarded | Opted out"
    );
    const currents = labeled.slice(2).map((item) => item.getAttribute("aria-current"));
    expect(currents).toEqual(["step", "date", "step", "false"]);
    const [complete, current, upcoming, error, plain] = itemsIn(0, 0, 1, 2, 3, 4);
    // The status text reads first, then the parts in the order they are written.
    expect(complete.textContent).toBe("Fullført 3 March 2024Placed");
    const expected: readonly [HTMLElement, string | null, string | null][] = [
      [complete, "Fullført ", null],
      [current, null, "step"],
      [upcoming, "Kommende ", null],
      [error, "Feil ", null],
      [plain, null, null],
    ];
    for (const [item, text, current] of expected) {
      const hidden = item.firstElementChild;
      expect(item.getAttribute("aria-current")).toBe(current);
      if (text === null) {
        expect(hidden?.getAttribute("data-slot")).toBe("timeline-indicator");
        continue;
      }
      // The status text is the Item's first child, visually hidden, before its parts.
      expect(hidden?.nextElementSibling?.getAttribute("data-timeline-part")).toMatch(/opposite|indicator/);
      expect(hidden?.textContent).toBe(text);
      if (hidden !== null) expectVisuallyHidden(hidden, "status text");
    }
  });

  it("merges consumer className last, forwards native attributes and ref, keeps defaults a forwarded undefined would erase, and sets Title levels", () => {
    const rootRef = createRef<HTMLOListElement>();
    const itemRef = createRef<HTMLLIElement>();
    const timeRef = createRef<HTMLTimeElement>();
    const descriptionRef = createRef<HTMLDivElement>();
    renderThemed(
      <Timeline.Root ref={rootRef} id="history" className="max-w-md" data-track="orders" role={undefined}>
        <Step ref={itemRef} className="gap-x-6 ring-1" data-step="1">
          <Timeline.Title className="uppercase">Order placed</Timeline.Title>
          <Timeline.Time
            ref={timeRef}
            date="2024-03-03T10:00:00.000Z"
            className="tabular-nums"
            id="placed-at">
            3 March 2024
          </Timeline.Time>
          <Timeline.Description ref={descriptionRef} className="text-sm" id="placed-copy">
            Confirmed at checkout.
          </Timeline.Description>
        </Step>
        <Timeline.Item>
          <Timeline.Indicator aria-hidden={undefined} data-testid="forwarded" />
          <Timeline.Indicator aria-hidden={false} data-testid="shown" />
          <Timeline.Content>
            <Timeline.Title level={2}>Outline</Timeline.Title>
          </Timeline.Content>
        </Timeline.Item>
      </Timeline.Root>
    );
    renderThemed(<Timeline.Root role="none" data-testid="replaced" />);
    // A forwarded `undefined` keeps the list role and the hidden rail; a defined value replaces them.
    const shown = (id: string, name: string): string | null =>
      page.getByTestId(id).element().getAttribute(name);
    expect([
      shown("forwarded", "aria-hidden"),
      shown("shown", "aria-hidden"),
      shown("replaced", "role"),
    ]).toEqual(["true", "false", "none"]);
    const root = listRoot();
    expect(root.getAttribute("role")).toBe("list");
    expect(rootRef.current).toBe(root);
    expect([root.id, root.getAttribute("data-track")]).toEqual(["history", "orders"]);
    expect(px(getComputedStyle(root).maxWidth)).toBe(448);

    const [item] = itemsIn(0, 0);
    expect(itemRef.current).toBe(item);
    const itemStyle = getComputedStyle(item);
    expect([item.getAttribute("data-step"), itemStyle.boxShadow === "none"]).toEqual(["1", false]);
    expect(px(itemStyle.columnGap)).toBe(24);

    expect(getComputedStyle(headingNamed("Order placed")).textTransform).toBe("uppercase");
    // A Title is a level 3 heading by default, and an explicit level replaces it; noMargin stays forced.
    const defaultTitle = headingNamed("Order placed", 3);
    const titleSlot = defaultTitle.getAttribute("data-slot");
    expect([titleSlot, px(getComputedStyle(defaultTitle).marginBottom)]).toEqual(["timeline-title", 0]);
    expect(headingNamed("Outline", 2).tagName).toBe("H2");
    const time = page.getByText("3 March 2024", { exact: true }).element();
    if (!(time instanceof HTMLTimeElement)) throw new Error("expected a time element");
    expect(timeRef.current).toBe(time);
    expect([time.id, time.getAttribute("datetime")]).toEqual(["placed-at", "2024-03-03T10:00:00.000Z"]);
    expect(getComputedStyle(time).fontVariantNumeric).toContain("tabular-nums");
    const description = page.getByText("Confirmed at checkout.", { exact: true }).element();
    if (!(description instanceof HTMLElement)) throw new Error("expected the description");
    expect(descriptionRef.current).toBe(description);
    expect([description.id, px(getComputedStyle(description).fontSize)]).toEqual(["placed-copy", 14]);
  });

  it("keeps a hidden Badges row hidden when a consumer forwards data-slot as undefined", () => {
    renderContents([
      <>
        <Timeline.Badges hidden data-slot={undefined}>
          <Timeline.Badge>Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const row = required(
      contentOf(itemsIn(0, 0)[0]).querySelector("[data-timeline-part=badges]") ?? undefined,
      "a row"
    );
    expect(row.getAttribute("data-slot")).toBe("timeline-badges");
    expect(getComputedStyle(row).display).toBe("none");
  });

  for (const indicatorSize of ["dot", "md", "lg"] as const) {
    for (const layout of ["vertical", "horizontal"] as const) {
      it(`keeps the ${layout} ${indicatorSize} rail invariants, each mark on its title and the first at the list start`, () => {
        renderEvents({ layout, indicatorSize }, { item: () => ({ status: "complete" }) });
        expectRail(itemsOf(listRoot()), { horizontal: layout === "horizontal" });
        const [first] = itemsIn(0, 0);
        const start = layout === "horizontal" ? box(markOf(first)).left : box(railOf(first).rail).left;
        expectNear(start, box(listRoot()).left, "first mark or rail flush with the list start");
        // No segment paints before the first mark or after the last; the ones between paint.
        expect(paintsOf(itemsOf(listRoot()))).toEqual(["0 1", "1 1", "1 0"]);
      });
    }

    it(`keeps the ${indicatorSize} rail geometry in a wide alternate list, with the body on alternating sides`, () => {
      renderEvents(
        { layout: "alternate", indicatorSize },
        { opposite: true, item: () => ({ status: "complete" }) }
      );
      const items = itemsOf(listRoot());
      expectRail(items);
      const [odd, even] = itemsIn(0, 0, 1);
      const railX = centerX(box(railOf(odd).rail));
      expect(box(contentOf(odd)).left).toBeGreaterThan(railX);
      expect(box(oppositeOf(odd)).right).toBeLessThan(railX);
      expect(box(contentOf(even)).right).toBeLessThan(railX);
      expect(box(oppositeOf(even)).left).toBeGreaterThan(railX);
      expectNear(centerX(box(railOf(even).rail)), railX, "both rails on one line");
    });
  }

  for (const layout of ["vertical", "horizontal"] as const) {
    for (const indicatorSize of ["md", "lg"] as const) {
      it(`keeps a ${layout} ${indicatorSize} rail, its dated cells and each dot when every part takes a consumer's data-slot and state attributes`, () => {
        // An unset default dot and an explicit childless Mark's dot, around a status mark.
        const mark = <Timeline.Mark {...renamedSlot(true)("mark")} />;
        const lanes: StepProps[] = [{}, { status: "complete" }, { indicator: mark }];
        renderEvents(
          { layout, indicatorSize },
          { opposite: true, renamed: true, item: (index) => lanes[index] ?? {} }
        );
        expectRail(itemsOf(listRoot()), { horizontal: layout === "horizontal" });
        const [first, statused, last] = itemsIn(0, 0, 1, 2);
        expect(shownGlyphs(markOf(statused)), "the complete mark's check").toHaveLength(1);
        for (const dot of [first, last]) expectNear(box(markOf(dot)).width, 8, "the dot");
      });
    }
  }

  for (const layout of ["vertical", "alternate"] as const) {
    it(`leaves a leading template and a hidden first, middle or last ${layout} Item out of the opposite column, rail ends, spacing and sides`, () => {
      // Each list hides one Item, or starts with a template, as React's streamed Suspense shell does.
      const cases = [0, 1, 2, "template"] as const;
      for (const hidden of cases) {
        const before = hidden === "template" ? <template /> : undefined;
        const item = (index: number): StepProps => (index === hidden ? { hidden: true, opposite: "Q1" } : {});
        renderEvents({ layout }, { before, item });
      }
      for (const [list, hidden] of cases.entries()) {
        const root = listRoot(list);
        const shown = itemsOf(root).filter((item) => !item.hidden);
        const [first, last] = [required(shown[0], "a shown Item"), required(shown.at(-1), "a shown Item")];
        const label = `${layout}, ${hidden === "template" ? "a leading template" : `item ${String(hidden)} hidden`}`;
        expectRail(shown);
        const ends = shown.map((item) => `${item === first ? 0 : 1} ${item === last ? 0 : 1}`);
        expect(paintsOf(shown), `${label}: no line before the first or after the last`).toEqual(ends);
        expect(getComputedStyle(contentOf(last)).paddingBlockEnd, `${label}: no trailing space`).toBe("0px");
        const sides = shown.map((item) => box(contentOf(item)).left > box(railOf(item).rail).left);
        const alternating = shown.map((_, at) => layout !== "alternate" || at % 2 === 0);
        expect(sides, `${label}: the body's sides`).toEqual(alternating);
        if (layout === "vertical")
          expectNear(box(railOf(first).rail).left, box(root).left, `${label}: no column`);
      }
    });
  }

  it("draws each status from the Item's data-status at every lane size, with no status on the Mark and every data-slot replaced", () => {
    const statuses = ["complete", "current", "upcoming", "error"] as const;
    // Each status Item's parts take a consumer's `data-slot` and state attributes, which the status styling
    // must not read.
    const slot = renamedSlot(true);
    renderThemed(
      <>
        {(["dot", "md", "lg"] as const).map((indicatorSize) => (
          <Timeline.Root key={indicatorSize} indicatorSize={indicatorSize} {...slot("list")}>
            {(["complete", "current", "upcoming"] as const).map((status) => (
              <Timeline.Item key={`glyph ${status}`} status={status} statusLabel="">
                <Timeline.Indicator>
                  <Timeline.Mark>
                    <svg viewBox="0 0 16 16" fill="currentColor">
                      <path d="M9.5 1 3 9h4.5L6 15l7-8.5H8.5z" />
                    </svg>
                  </Timeline.Mark>
                </Timeline.Indicator>
              </Timeline.Item>
            ))}
            {statuses.map((status) => (
              <Timeline.Item key={status} status={status} statusLabel="" {...slot("event")}>
                <Timeline.Indicator {...slot("rail")}>
                  <Timeline.Mark {...slot("mark")} />
                </Timeline.Indicator>
                <Timeline.Content {...slot("body")}>
                  <Timeline.Title>{`${indicatorSize} ${status}`}</Timeline.Title>
                </Timeline.Content>
              </Timeline.Item>
            ))}
          </Timeline.Root>
        ))}
      </>
    );
    for (const [list, size] of ["dot", "md", "lg"].entries()) {
      // A Mark with a glyph fills the lane in the status's colors, as the childless complete mark does.
      const [glyphed, completeItem] = itemsIn(list, 0, 3);
      expectNear(box(markOf(glyphed)).width, box(markOf(completeItem)).width, `${size}: glyph mark fills`);
      // A Mark around children is measured through them, so it carries no skeleton role.
      expect(markOf(glyphed).hasAttribute("data-skeleton-part"), `${size}: no skeleton role`).toBe(false);
      // A glyph in a ringed Mark takes the ring's color.
      for (const ringed of itemsIn(list, 1, 2).map(markOf)) {
        const color = getComputedStyle(required(ringed.querySelector("svg") ?? undefined, "a glyph")).color;
        expect(color, `${size}: glyph in the ring's color`).toBe(getComputedStyle(ringed).borderTopColor);
      }
      const marks = itemsIn(list, 3, 4, 5, 6).map(markOf);
      const [complete, current, upcoming, error] = marks.map((mark) => getComputedStyle(mark));
      const label = `${size}: `;
      expect(complete?.backgroundColor, `${label}complete fills`).not.toBe("rgba(0, 0, 0, 0)");
      const ring = px(current?.borderTopWidth ?? "");
      expect(ring, `${label}current rings`).toBeGreaterThan(0);
      const unfilled = [px(upcoming?.borderTopWidth ?? ""), upcoming?.backgroundColor];
      expect(unfilled, `${label}upcoming rings, unfilled`).toEqual([ring, "rgba(0, 0, 0, 0)"]);
      expect(error?.backgroundColor, `${label}error fills`).toBe(themeColor("--error"));
      // At dot size the error mark is a rotated square; from md it is a circle with a cross.
      const rotatedSquare = [error?.rotate, px(error?.borderTopLeftRadius ?? "") === 0];
      expect(rotatedSquare, `${label}error mark`).toEqual(size === "dot" ? ["45deg", true] : ["0deg", false]);
      const glyphs = itemsIn(list, 3, 6).map((item) => shownGlyphs(markOf(item)).length);
      expect(glyphs, `${label}check and cross`).toEqual(size === "dot" ? [0, 0] : [1, 1]);
      if (size === "dot") {
        const square = required(marks[3], "an error mark");
        const halo = required(marks[1]?.querySelector('[data-glyph="halo"]') ?? undefined, "a halo");
        square.style.rotate = "none";
        const sides = [box(square).width, box(square).height, box(halo).width, box(halo).height];
        square.style.removeProperty("rotate");
        expect(sides, "dot: the error square and the inner dot").toEqual(DOT_SQUARE_AND_CORE);
      }
    }
  });

  it("keeps the rail on one line when only some Items have opposite content, which wraps unbroken text", () => {
    renderEvents({}, { width: 240, item: (index) => (index === 0 ? { opposite: ADDRESS } : {}) });
    const [dated, undated] = itemsIn(0, 0, 1);
    expectRail(itemsOf(listRoot()));
    expect(box(railOf(dated).rail).left).toBeGreaterThan(box(oppositeOf(dated)).right);
    expectNear(box(contentOf(undated)).left, box(contentOf(dated)).left, "bodies on one edge");
    expectNear(centerY(firstLine(oppositeOf(dated))), centerY(box(markOf(dated))), "date on the mark");
    expectTextInside(oppositeOf(dated), "the vertical opposite");
  });

  it("breaks an unbroken vertical title inside its row when the list is a flex item beside a fixed aside", () => {
    renderThemed(
      <div data-testid="row" style={{ display: "flex", width: 320 }}>
        <aside style={{ flex: "none", width: 120 }}>Filters</aside>
        <Timeline.Root>
          <Step>
            <Timeline.Title>meterreadingconfirmations@gridcompany.example</Timeline.Title>
          </Step>
        </Timeline.Root>
      </div>
    );
    // Oracle: the row the consumer sized. The list, and the title's every line, end inside it.
    const row = page.getByTestId("row").element();
    expect(box(listRoot()).right).toBeLessThanOrEqual(box(row).right + TOLERANCE);
    expectTextInside(titleOf(itemsIn(0, 0)[0]), "the title");
  });

  for (const layout of ["vertical", "alternate", "horizontal"] as const) {
    it(`shares one ${layout} line between a dot and an Avatar, and centers an Avatar and a Loader in the lane`, () => {
      const avatarNode = (
        <Avatar.Root>
          <Avatar.Fallback>KN</Avatar.Fallback>
        </Avatar.Root>
      );
      const lanes = [{}, { indicator: avatarNode }, { indicator: <Loader className="p-0" /> }];
      renderEvents({ layout, indicatorSize: "lg" }, { item: (index) => lanes[index] ?? {} });
      const [dot, avatar, loader] = itemsIn(0, 0, 1, 2);
      const spinner = markOf(loader).querySelector("svg");
      if (spinner === null) throw new Error("expected the spinner");
      // The line's center across the direction of travel: x in a vertical rail, y in a horizontal one.
      const across = layout === "horizontal" ? centerY : centerX;
      const along = layout === "horizontal" ? centerX : centerY;
      const line = across(box(railOf(dot).outgoing));
      for (const [label, node, item] of [
        ["dot", markOf(dot), dot],
        ["avatar", markOf(avatar), avatar],
        ["spinner", spinner, loader],
      ] as const) {
        expectNear(across(box(node)), line, `${label} on the line`);
        expectNear(along(box(node)), along(box(indicatorOf(item))), `${label} centered in the lane`);
      }
      if (layout !== "horizontal") {
        const title = centerY(firstLine(titleOf(avatar)));
        expectNear(centerY(box(markOf(avatar))), title, "avatar on the title line");
      }
      // The mark and the skeleton role stay off a custom node.
      expect(avatar.querySelector("[data-slot=timeline-mark]")).toBeNull();
      expect(indicatorOf(avatar).hasAttribute("data-skeleton-part")).toBe(false);
    });
  }

  it("folds a narrow lg alternate list to one side, the date above the body and on the mark, an undated Item on one row", () => {
    const longDate = "Tuesday 12 March 2024, after the meter reading window closed";
    renderThemed(
      <div className="w-72">
        <Timeline.Root layout="alternate" indicatorSize="lg">
          {EVENTS.map((event, index) => (
            <Step
              key={event.title}
              status="complete"
              statusLabel=""
              opposite={
                <Timeline.Time date={event.date}>{index === 1 ? longDate : event.time}</Timeline.Time>
              }>
              <Timeline.Title>{event.title}</Timeline.Title>
              <Timeline.Description>{event.copy}</Timeline.Description>
            </Step>
          ))}
          <Timeline.Item status="upcoming" statusLabel="">
            <Timeline.Opposite hidden>
              <Timeline.Time date="2024-05-01">1 May 2024</Timeline.Time>
            </Timeline.Opposite>
            <Timeline.Indicator />
            <Timeline.Content>
              <Timeline.Title>Title only</Timeline.Title>
            </Timeline.Content>
          </Timeline.Item>
        </Timeline.Root>
      </div>
    );
    // An Item whose opposite cell is hidden keeps one row: its body starts at the top, its title on the mark.
    const [bare] = itemsIn(0, 3);
    expectNear(box(contentOf(bare)).top, box(bare).top, "the bare body starts on the first row");
    expectNear(centerY(box(markOf(bare))), centerY(firstLine(titleOf(bare))), "bare mark on its title");
    const items = itemsOf(listRoot()).slice(0, 3);
    items.forEach((item, index) => {
      const opposite = oppositeOf(item);
      const content = contentOf(item);
      const rail = box(railOf(item).rail);
      expect(box(opposite).left, `item ${String(index)} date beside the rail`).toBeGreaterThan(rail.right);
      expectNear(box(content).left, box(opposite).left, `item ${String(index)} one text edge`);
      expectNear(box(content).top, box(opposite).bottom, `item ${String(index)} body under the date, no gap`);
      expect(rail.bottom, `item ${String(index)} rail beside both`).toBeGreaterThanOrEqual(
        box(content).bottom - TOLERANCE
      );
    });
    // Each mark centers on its date, the first line of the stacked cells.
    expectRail(items, { anchor: oppositeOf });
    const [wrapped] = itemsIn(0, 1);
    expect(box(oppositeOf(wrapped)).height).toBeGreaterThan(firstLine(oppositeOf(wrapped)).height * 2);
  });

  for (const indicatorSize of ["dot", "md", "lg"] as const) {
    it(`keeps 40% of a narrow vertical ${indicatorSize} row for the body beside a date at 200% text`, () => {
      renderEvents({ indicatorSize }, { width: 320, opposite: true });
      const html = document.documentElement;
      try {
        // At a 32px root a 7rem date column is 224px, more than two thirds of the 320px row.
        html.style.fontSize = "32px";
        itemsOf(listRoot()).forEach((item, index) => {
          const label = `item ${String(index)}`;
          // Oracle: the 40% the Opposite JSDoc documents for this list.
          expect(box(contentOf(item)).width / box(item).width, `${label} body share`).toBeGreaterThanOrEqual(
            0.4
          );
          expect(box(oppositeOf(item)).right, `${label} date before the rail`).toBeLessThanOrEqual(
            box(railOf(item).rail).left
          );
          expectTextInside(oppositeOf(item), `${label} date`);
        });
      } finally {
        html.style.removeProperty("font-size");
      }
    });
  }

  it("keeps each date and Description on one line in a vertical list that sizes to its content", () => {
    const date = (label: string): ReactNode => <Timeline.Time date="2024-03-12">{label}</Timeline.Time>;
    renderThemed(
      withLocale(
        "en-US",
        <>
          {/* A dated first Item, then undated Items whose bodies are the widest. */}
          <div>
            <div style={{ display: "inline-block" }}>
              <Timeline.Root>
                <Step opposite={date("3 March 2024")}>
                  <Timeline.Title>Order placed</Timeline.Title>
                  <Timeline.Description>Confirmed.</Timeline.Description>
                </Step>
                <Step>
                  <Timeline.Title>Meter reading received</Timeline.Title>
                  <Timeline.Description>Submitted by the customer.</Timeline.Description>
                </Step>
                <Step>
                  <Timeline.Title>Invoice issued</Timeline.Title>
                  <Timeline.Description>Ready for payment.</Timeline.Description>
                </Step>
              </Timeline.Root>
            </div>
          </div>
          {/* Every Item dated, with a one-word Title and no Description. */}
          <div>
            <div style={{ display: "inline-block" }}>
              <Timeline.Root>
                {["Placed", "Shipped", "Delivered"].map((title) => (
                  <Step key={title} opposite={date("12 March 2024")}>
                    <Timeline.Title>{title}</Timeline.Title>
                  </Step>
                ))}
              </Timeline.Root>
            </div>
          </div>
        </>
      )
    );
    const cells = [0, 1].flatMap((list) =>
      itemsOf(listRoot(list)).flatMap((item) => [
        ...item.querySelectorAll<HTMLElement>("[data-timeline-part=time], [data-timeline-part=description]"),
      ])
    );
    // Each text in its cell, in order; `wordLineCount` throws when a cell does not hold its text.
    const texts = [
      "3 March 2024",
      "Confirmed.",
      "Submitted by the customer.",
      "Ready for payment.",
      "12 March 2024",
      "12 March 2024",
      "12 March 2024",
    ];
    expect(cells).toHaveLength(texts.length);
    expect(texts.map((text, index) => wordLineCount(required(cells[index], text), text))).toEqual([
      1, 1, 1, 1, 1, 1, 1,
    ]);
  });

  it("keeps a date column with its date inside it in a vertical list as narrow as its content allows", () => {
    renderThemed(
      withLocale(
        "en-US",
        // A dated first Item, then undated Items.
        <div style={{ width: "min-content" }}>
          <Timeline.Root>
            <Step opposite={<Timeline.Time date="2024-03-12">12 March 2024</Timeline.Time>}>
              <Timeline.Title>Order placed</Timeline.Title>
            </Step>
            <Step>
              <Timeline.Title>Invoice issued</Timeline.Title>
            </Step>
          </Timeline.Root>
        </div>
      )
    );
    const date = oppositeOf(required(itemsOf(listRoot())[0], "dated Item"));
    expect(box(date).width, "date column width").toBeGreaterThan(0);
    expectTextInside(date, "date");
  });

  it("wraps horizontal Item text, unbroken text too, inside a horizontal ScrollArea, which overflows and scrolls sideways", () => {
    const copy = "The grid company confirmed the reading and forwarded it to the supplier for billing.";
    renderThemed(
      <ScrollArea.Root orientation="horizontal" className="w-80">
        <Timeline.Root layout="horizontal">
          {EVENTS.map((event, index) => (
            <Step key={event.title}>
              <Timeline.Title>{index === 0 ? ADDRESS : event.title}</Timeline.Title>
              <Timeline.Description>{copy}</Timeline.Description>
            </Step>
          ))}
        </Timeline.Root>
      </ScrollArea.Root>
    );
    const root = listRoot();
    const viewport = root.closest("[data-slot=scroll-area-viewport]");
    if (!(viewport instanceof HTMLElement)) throw new Error("expected the viewport");
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
    viewport.scrollLeft = 80;
    expect(viewport.scrollLeft, "the viewport scrolls sideways").toBe(80);
    expectTextInside(contentOf(itemsIn(0, 0)[0]), "the horizontal title");
    for (const item of itemsOf(root)) {
      const description = contentOf(item).querySelector("[data-slot=timeline-description]");
      if (description === null) throw new Error("expected a description");
      const line = firstLine(description);
      expect(box(description).height, "description wraps").toBeGreaterThan(line.height * 2);
      expect(box(description).width, "description narrower than the copy on one line").toBeLessThan(
        copy.length * 4
      );
    }
  });

  it("keeps a nested list's own layout, lane size and alignment inside a horizontal list and an alternate Item", () => {
    const nested = (
      <Timeline.Root>
        <Step>
          <Timeline.Title>Reading checked</Timeline.Title>
        </Step>
        <Step>
          <Timeline.Title>Reading approved</Timeline.Title>
        </Step>
      </Timeline.Root>
    );
    renderThemed(
      <div style={{ width: 768 }}>
        <Timeline.Root layout="horizontal" indicatorSize="lg">
          <Step>
            <Timeline.Title>Outer</Timeline.Title>
            {nested}
          </Step>
          <Step>
            <Timeline.Title>Outer next</Timeline.Title>
          </Step>
        </Timeline.Root>
        <Timeline.Root layout="alternate" indicatorSize="lg">
          <Step>
            <Timeline.Title>Odd</Timeline.Title>
          </Step>
          <Step status="complete" statusLabel="">
            <Timeline.Title>Even</Timeline.Title>
            {nested}
          </Step>
        </Timeline.Root>
      </div>
    );
    for (const index of [1, 3]) {
      const [first, second] = itemsIn(index, 0, 1);
      expect(box(second).top, `list ${String(index)} stacks`).toBeGreaterThanOrEqual(box(first).bottom);
      expectNear(box(second).left, box(first).left, `nested list ${String(index)} items on one edge`);
      expect(getComputedStyle(contentOf(first)).textAlign).toBe("start");
      expect(box(railOf(first).rail).left).toBeLessThan(box(contentOf(first)).left);
      expectRail([first, second]);
      // The nested list keeps its own dot lane, narrower than the outer list's lg lane.
      const [outer] = itemsIn(index - 1, 0);
      expectNear(box(indicatorOf(first)).width, box(markOf(first)).width, "the nested lane is a dot wide");
      // The outer rail's cross size is its lane: its width in a vertical list, its height in a
      // horizontal one.
      const outerRail = box(railOf(outer).rail);
      expect(box(indicatorOf(first)).width).toBeLessThan(Math.min(outerRail.width, outerRail.height));
    }
    // The complete outer Item draws a check; the dot nested in its body takes neither its fill nor its glyph.
    const [, completeOuter] = itemsIn(2, 0, 1);
    const [nestedDot] = itemsIn(3, 0);
    const glyphs = [completeOuter, nestedDot].map((item) => shownGlyphs(markOf(item)).length);
    expect(glyphs, "a check outside, none on the nested dot").toEqual([1, 0]);
    const [nestedFill, outerFill] = [nestedDot, completeOuter].map((item) => getComputedStyle(markOf(item)));
    expect(nestedFill?.backgroundColor).not.toBe(outerFill?.backgroundColor);
    // The outer even Item puts its body before the rail and aligns it to the rail.
    const [even] = itemsIn(2, 1);
    expect(getComputedStyle(contentOf(even)).textAlign).toBe("end");
  });

  it("reserves no column for an empty or hidden Opposite, draws no mark for an Indicator of null, and renders 0", () => {
    const dateWhen = (shown: boolean): ReactNode =>
      shown && <Timeline.Time date="2024-03-03">3 March 2024</Timeline.Time>;
    renderThemed(
      <Timeline.Root indicatorSize="md">
        <Step opposite={dateWhen(false)} indicator={null}>
          <Timeline.Title>Order placed</Timeline.Title>
        </Step>
        <Step opposite={true}>
          <Timeline.Title>Meter reading received</Timeline.Title>
        </Step>
        <Step opposite="">
          <Timeline.Title>Invoice issued</Timeline.Title>
        </Step>
        <Timeline.Item>
          <Timeline.Opposite hidden>
            <Timeline.Time date="2024-05-01">1 May 2024</Timeline.Time>
          </Timeline.Opposite>
          <Timeline.Indicator />
          <Timeline.Content>
            <Timeline.Title>Payment received</Timeline.Title>
          </Timeline.Content>
        </Timeline.Item>
      </Timeline.Root>
    );
    renderThemed(
      <Timeline.Root indicatorSize="md">
        <Step opposite={0} indicator={0}>
          <Timeline.Title>Zero readings</Timeline.Title>
        </Step>
      </Timeline.Root>
    );
    // A numeric 0 still renders, as a cell and as a lane.
    const [zero] = itemsIn(1, 0);
    expect(oppositeOf(zero).textContent).toBe("0");
    expect(indicatorOf(zero).textContent).toBe("0");
    const root = listRoot();
    const items = itemsOf(root);
    for (const item of items) {
      expect(getComputedStyle(oppositeOf(item)).display, "an empty or hidden Opposite takes no room").toBe(
        "none"
      );
      expectNear(box(railOf(item).rail).left, box(root).left, "rail at the list start");
    }
    expect(railOf(items[0] ?? root).indicator, "an Indicator of null draws no mark").toBeUndefined();
    expectRail(items);
  });

  it("keeps one line through markless Items (null, false, empty) to the last one's text, with dates that wrap above a horizontal rail", () => {
    const longDate = "Tuesday 12 March 2026, after the meter reading window closed";
    // The horizontal list's dates, by Item: the third Item has none, and the second wraps.
    const dateOf = (index: number): ReactNode =>
      index === 2 ? undefined : (
        <Timeline.Time date="2026-01-15">
          {index === 1 ? longDate : `Q${String(index + 1)} 2026`}
        </Timeline.Time>
      );
    renderThemed(
      <>
        {(["vertical", "horizontal"] as const).map((layout) => (
          <div key={layout} style={{ width: 960 }}>
            <Timeline.Root layout={layout} indicatorSize="md">
              {[undefined, null, false, ""].map((indicator, index) => (
                <Step
                  key={String(indicator)}
                  {...(indicator === undefined ? { status: "complete", statusLabel: "" } : { indicator })}
                  opposite={layout === "horizontal" ? dateOf(index) : undefined}>
                  <Timeline.Title>{`${layout} ${String(index)}`}</Timeline.Title>
                </Step>
              ))}
            </Timeline.Root>
          </div>
        ))}
      </>
    );
    // The markless Items pass the rail invariants; the last one's line reaches its text.
    expectRail(itemsOf(listRoot(0)));
    expectRail(itemsOf(listRoot(1)), { horizontal: true });
    for (const bare of [...itemsIn(0, 1, 2, 3), ...itemsIn(1, 1, 2, 3)])
      expect(railOf(bare).indicator).toBeUndefined();
    const [verticalLast] = itemsIn(0, 3);
    const [wrapped, horizontalLast] = itemsIn(1, 1, 3);
    const vertical = centerY(firstLine(headingNamed("vertical 3")));
    expectNear(box(railOf(verticalLast).incoming).bottom, vertical, "the vertical line reaches its title");
    const horizontal = firstLine(headingNamed("horizontal 3")).left;
    expectNear(box(railOf(horizontalLast).incoming).right, horizontal, "the horizontal line reaches it");
    // In the horizontal list each date sits above the rail and each body under it, though one date wraps.
    const wrappedDate = oppositeOf(wrapped);
    expect(box(wrappedDate).height, "the long date wraps").toBeGreaterThan(firstLine(wrappedDate).height * 2);
    for (const [index, item] of itemsOf(listRoot(1)).entries()) {
      const rail = box(railOf(item).rail);
      const placed = [
        box(contentOf(item)).top >= rail.bottom - TOLERANCE,
        index === 2 || box(oppositeOf(item)).bottom <= rail.top + TOLERANCE,
      ];
      expect(placed, `item ${String(index)} body under the rail, any date above`).toEqual([true, true]);
    }
  });

  it("gives bare opposite text, a direct Time and a leading Time the title's line height, and keeps a child's own", () => {
    renderThemed(
      <Timeline.Root>
        <Step opposite={<p className="leading-none">Q1 2026</p>}>
          <Timeline.Title>Smart meters</Timeline.Title>
        </Step>
        <Step opposite="3 March">
          <Timeline.Title>Order placed</Timeline.Title>
        </Step>
        <Step opposite={<Timeline.Time date="2026-04-15">15 April 2026</Timeline.Time>}>
          <Timeline.Title>Hourly prices</Timeline.Title>
        </Step>
        <Step
          opposite={
            <Timeline.Time date="2026-05-02" className="leading-none">
              2 May 2026
            </Timeline.Time>
          }>
          <Timeline.Time date="2026-05-01">1 May 2026</Timeline.Time>
          <Timeline.Time date="2026-05-03">3 May 2026</Timeline.Time>
        </Step>
        <Step>
          <Timeline.Time date="2026-05-04" className="leading-none">
            4 May 2026
          </Timeline.Time>
        </Step>
      </Timeline.Root>
    );
    // Bare text takes the title's line height from the cell, so it centers on the mark.
    const [bare] = itemsIn(0, 1);
    expect(getComputedStyle(oppositeOf(bare)).lineHeight).toBe(getComputedStyle(titleOf(bare)).lineHeight);
    expectNear(centerY(firstLine(oppositeOf(bare))), centerY(box(markOf(bare))), "bare date on the mark");
    const quarter = page.getByText("Q1 2026").element();
    expect(getComputedStyle(quarter).lineHeight).toBe(getComputedStyle(quarter).fontSize);
    const time = page.getByText("15 April 2026").element();
    const titleLine = getComputedStyle(headingNamed("Hourly prices")).lineHeight;
    expect(getComputedStyle(time).lineHeight).toBe(titleLine);
    // A leading Time takes the line, one after it keeps its own, and a consumer's leading-none wins.
    const lines = ["1 May 2026", "3 May 2026"].map((date) =>
      getComputedStyle(page.getByText(date).element())
    );
    expect(lines.map((style) => style.lineHeight)).toEqual([titleLine, "20px"]);
    for (const date of ["2 May 2026", "4 May 2026"]) {
      const style = getComputedStyle(page.getByText(date).element());
      expect(style.lineHeight, `${date}: leading-none`).toBe(style.fontSize);
    }
  });

  it("draws each mark, the default dot, glyph, ring and connector in forced-colors mode", async () => {
    await withForcedColors("active", async () => {
      renderThemed(
        <Timeline.Root indicatorSize="md">
          {(["complete", "current", "upcoming", "error"] as const).map((status) => (
            <Step key={status} status={status} statusLabel="">
              <Timeline.Title>{status}</Timeline.Title>
              <Timeline.Description>Every status draws in system colors.</Timeline.Description>
            </Step>
          ))}
          <Step>
            <Timeline.Title>No status</Timeline.Title>
          </Step>
        </Timeline.Root>
      );
      const root = listRoot();
      const [complete, current, upcoming, error, plain] = itemsIn(0, 0, 1, 2, 3, 4);
      const ring = (item: HTMLElement): DOMRect => {
        const mark = box(markOf(item));
        return new DOMRect(mark.left, centerY(mark) - 1, 2, 2);
      };
      const outgoing = box(railOf(complete).outgoing);
      const connector = new DOMRect(outgoing.left, outgoing.top + 2, 1, 8);
      expect(
        await differsFromCanvas(root, [
          middleOf(markOf(complete), 4),
          ring(current),
          middleOf(markOf(current), 2),
          ring(upcoming),
          middleOf(markOf(error), 4),
          middleOf(markOf(plain), 4),
          connector,
        ])
      ).toEqual([true, true, true, true, true, true, true]);
      // Each glyph on a filled mark paints in Canvas, so it stays visible on the CanvasText fill:
      // inside the circle's inscribed square, the mark shows both colors.
      const probe = document.createElement("span");
      probe.style.color = "Canvas";
      probe.style.backgroundColor = "CanvasText";
      root.append(probe);
      const canvasColor = getComputedStyle(probe).color;
      const canvas = toSrgb(canvasColor);
      const canvasText = toSrgb(getComputedStyle(probe).backgroundColor);
      // Out of the list before any screenshot, so the real last Item stays last.
      probe.remove();
      const near = (pixel: readonly number[], { r, g, b }: { r: number; g: number; b: number }): boolean =>
        [r, g, b].every((value, channel) => Math.abs((pixel[channel] ?? Number.NaN) - value * 255) <= 8);
      for (const [label, item] of Object.entries({ complete, error })) {
        const mark = markOf(item);
        const { width } = box(mark);
        const inset = Math.ceil(width * 0.2);
        const span = Math.floor(width) - 2 * inset;
        const points = Array.from({ length: span * span }, (_, at): readonly [number, number] => [
          inset + (at % span),
          inset + Math.floor(at / span),
        ]);
        const glyph = required(shownGlyphs(mark)[0], "a glyph");
        expect(getComputedStyle(glyph).color, `${label} glyph color`).toBe(canvasColor);
        const pixels = await pixelsAt(mark, points);
        const shows = (color: { r: number; g: number; b: number }): boolean =>
          pixels.some((pixel) => near(pixel, color));
        const shown = [shows(canvas), shows(canvasText)];
        expect(shown, `${label} glyph in Canvas on a CanvasText fill`).toEqual([true, true]);
      }
    });
  });
});

describe("Timeline geometry", () => {
  it("puts each vertical mark and inner dot on whole pixels and on its title's line box at fractional roots", () => {
    for (const indicatorSize of ["dot", "md"] as const) {
      renderEvents({ indicatorSize }, { item: () => ({ status: "current" }) });
    }
    const html = document.documentElement;
    try {
      for (const root of [12, 14, 18, 18.4]) {
        html.style.fontSize = `${String(root)}px`;
        for (const item of [0, 1].flatMap((list) => itemsOf(listRoot(list)))) {
          // The line box, not the text's glyph box: Chromium sets the glyphs up to a pixel above
          // the middle of a fractional line box, past the rail fixture's tolerance.
          const title = titleOf(item);
          const line = box(title).top + px(getComputedStyle(title).lineHeight) / 2;
          const halo = required(markOf(item).querySelector('[data-glyph="halo"]') ?? undefined, "a halo");
          const [mark, core] = [box(markOf(item)), box(halo)];
          // The mark's top a whole pixel into its Item, its width even, and the inner dot's inset whole.
          const offsets = [
            mark.top - box(item).top,
            mark.width / 2,
            core.top - mark.top,
            core.left - mark.left,
          ];
          const label = `${String(root)}px root, ${title.textContent}`;
          expect(
            offsets.filter((at) => !Number.isInteger(at)),
            label
          ).toEqual([]);
          expect(Math.abs(centerY(mark) - line), `${label}: on the line`).toBeLessThanOrEqual(LAYOUT_UNIT);
        }
      }
    } finally {
      html.style.removeProperty("font-size");
    }
  });

  it("centers a one-line badge on the mark and starts its row at the body's start under a consumer's gap", () => {
    renderContents([
      <>
        <Timeline.Badges className="gap-2">
          <Timeline.Badge>Start product</Timeline.Badge>
          <Timeline.Badge size="sm">Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const [item] = itemsIn(0, 0);
    const mark = centerY(box(markOf(item)));
    // Each size sits by its own one-line height, so the 20px sm badge centers too.
    const offs = [...contentOf(item).querySelectorAll("[data-slot=timeline-badge]")].map((badge) =>
      Math.abs(centerY(box(badge)) - mark)
    );
    expect(
      offs.map((off) => off <= LAYOUT_UNIT),
      "each badge on the mark"
    ).toEqual([true, true]);
    expect(box(leadOf(item)).left, "no indent").toBe(box(contentOf(item)).left);
  });

  it("lets the Time or Description after a hidden, all-hidden or empty Badges row lead", () => {
    renderContents([
      <>
        <Timeline.Badges hidden>
          <Timeline.Badge>Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Time date="2026-04-14">14 April 2026</Timeline.Time>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
      <>
        <Timeline.Badges>
          <Timeline.Badge hidden>Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Time date="2026-04-15">15 April 2026</Timeline.Time>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
      <>
        <Timeline.Badges />
        <Timeline.Description>{ADDRESS}</Timeline.Description>
      </>,
    ]);
    const items = itemsOf(listRoot());
    expectRail(items, { anchor: leadOf });
    // Each leading part takes the title's line, so its line box centers on the mark exactly.
    for (const item of items) {
      const lead = leadOf(item);
      const line = box(lead).top + px(getComputedStyle(lead).lineHeight) / 2;
      const off = Math.abs(centerY(box(markOf(item))) - line);
      expect(off, `${lead.textContent}: on the line`).toBeLessThanOrEqual(LAYOUT_UNIT);
    }
  });

  it("lets a Time lead after an empty Badges row when a populated row follows it", () => {
    renderContents([
      <>
        <Timeline.Badges />
        <Timeline.Time date="2026-04-14">14 April 2026</Timeline.Time>
        <Timeline.Badges>
          <Timeline.Badge>Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const [item] = itemsIn(0, 0);
    const time = required(contentOf(item).querySelector("time") ?? undefined, "a time");
    // The Time takes the Title's line, so its line box centers on the mark exactly.
    expect(px(getComputedStyle(time).lineHeight)).toBe(px(getComputedStyle(titleOf(item)).lineHeight));
    const line = box(time).top + px(getComputedStyle(time).lineHeight) / 2;
    expect(Math.abs(centerY(box(markOf(item))) - line), "on the line").toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  it("wraps a long label inside its badge and its Badges row, above the Title, the mark beside its first line and a short sibling's pill", () => {
    renderContents([
      <>
        <Timeline.Badges style={{ maxWidth: 80 }}>
          <Timeline.Badge>Waiting for supplier confirmation</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
      <>
        <Timeline.Badges>
          <Timeline.Badge>Spot</Timeline.Badge>
          <Timeline.Badge style={{ maxWidth: 80 }}>Waiting for supplier confirmation</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const [item, shared] = itemsIn(0, 0, 1);
    const label = leadOf(item);
    const row = required(contentOf(item).querySelector("[data-slot=timeline-badges]") ?? undefined, "a row");
    const [pill, title] = [box(label), titleOf(item)];
    const fits = [
      pill.height > px(getComputedStyle(title).lineHeight),
      pill.right <= box(row).right,
      pill.bottom <= box(title).top,
    ];
    expect(fits, "wraps, inside its row, above the Title").toEqual([true, true, true]);
    expectNear(centerY(firstLine(label)), centerY(box(markOf(item))), "the mark beside the first line");
    // A short Badge beside a wrapping one on the row's first line keeps its own box, on the mark.
    const [spot, supplier] = [...contentOf(shared).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    expect(supplier?.top ?? Number.NaN, "both on the first line").toBeLessThan(spot?.bottom ?? Number.NaN);
    expect(supplier?.height ?? 0, "the second wraps").toBeGreaterThan(spot?.height ?? 0);
    const off = Math.abs(centerY(required(spot, "a short pill")) - centerY(box(markOf(shared))));
    expect(off, "the short pill on the mark").toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  // A pending Suspense boundary with a null fallback in React's streamed shell leaves a `template`.
  it("counts a streamed template, or a hidden Title, as no badge and no part before a leading Time", () => {
    renderContents([
      <>
        <Timeline.Badges>
          <template />
        </Timeline.Badges>
        <Timeline.Time date="2026-12-09">Effective 9 December</Timeline.Time>
      </>,
      <>
        <template />
        <Timeline.Time date="2026-12-10">Effective 10 December</Timeline.Time>
      </>,
      <>
        <Timeline.Title hidden>Product selected</Timeline.Title>
        <Timeline.Time date="2026-12-11">Effective 11 December</Timeline.Time>
      </>,
    ]);
    const items = itemsOf(listRoot());
    const row = required(
      contentOf(itemsIn(0, 0)[0]).querySelector("[data-slot=timeline-badges]") ?? undefined,
      "a row"
    );
    expect(getComputedStyle(row).display, "the row takes no room").toBe("none");
    for (const item of items) {
      const lead = leadOf(item);
      const line = box(lead).top + px(getComputedStyle(lead).lineHeight) / 2;
      const off = Math.abs(centerY(box(markOf(item))) - line);
      expect(off, `${lead.textContent}: on the line`).toBeLessThanOrEqual(LAYOUT_UNIT);
    }
  });

  it("lines the Badges row up with its body's text in a wide alternate list", () => {
    renderThemed(
      <div style={{ width: 640 }}>
        <Timeline.Root layout="alternate">
          {["Bulk", "Main fund"].map((label) => (
            <Step key={label}>
              <Timeline.Badges data-slot="history-badges">
                <Timeline.Badge data-slot="history-badge">{label}</Timeline.Badge>
              </Timeline.Badges>
              <Timeline.Title>Fixed price</Timeline.Title>
            </Step>
          ))}
        </Timeline.Root>
      </div>
    );
    const [odd, even] = itemsIn(0, 0, 1);
    const [bulk, fund] = ["Bulk", "Main fund"].map((text) => box(page.getByText(text).element()));
    const edges = [bulk?.left === box(contentOf(odd)).left, fund?.right === box(contentOf(even)).right];
    expect(edges, "the badges at the start and the end of their bodies").toEqual([true, true]);
  });

  it("centers the mark and every badge of a leading row with an lg badge on that badge at each lane size and at fractional roots", () => {
    for (const indicatorSize of ["dot", "md", "lg"] as const) {
      renderThemed(
        withLocale(
          "en-US",
          <div style={{ width: 320 }}>
            <Timeline.Root indicatorSize={indicatorSize}>
              <Step status="complete">
                <Timeline.Badges>
                  <Timeline.Badge>Start product</Timeline.Badge>
                  <Timeline.Badge size="lg">Spot</Timeline.Badge>
                </Timeline.Badges>
                <Timeline.Title>Fixed price</Timeline.Title>
              </Step>
            </Timeline.Root>
          </div>
        )
      );
    }
    const items = [0, 1, 2].map((list) => itemsIn(list, 0)[0]);
    // The lg badge is 30px tall, so the dot centers 15px down, past the Title's 11px, and the md
    // and lg lanes keep their own 16px and 20px.
    const leads = items.map((item) => centerY(box(markOf(item))) - box(item).top);
    expect(leads, "each mark's center below its Item's start").toEqual([15, 16, 20]);
    const html = document.documentElement;
    try {
      for (const root of [12, 14, 18, 18.4]) {
        html.style.fontSize = `${String(root)}px`;
        for (const item of items) {
          const mark = box(markOf(item));
          const label = `${String(root)}px root, ${String(mark.width)}px mark`;
          expect(Number.isInteger(mark.top - box(item).top), `${label}: on a whole pixel`).toBe(true);
          // At an 18.4px root Chromium floors the Content's padding and the badge box's height to its
          // layout unit, which leaves a badge up to two units off the mark.
          const tolerance = (root === 18.4 ? 2 : 1) * LAYOUT_UNIT;
          for (const badge of contentOf(item).querySelectorAll("[data-slot=timeline-badge]")) {
            const off = Math.abs(centerY(box(badge)) - centerY(mark));
            const at = `${label}, ${String(badge.textContent)}: on the mark`;
            expect(off, at).toBeLessThanOrEqual(tolerance);
          }
        }
      }
    } finally {
      html.style.removeProperty("font-size");
    }
  });

  it("keeps the Title's line when the leading row's lg badge or the row is hidden, or the lg badge follows the Title", () => {
    renderContents([
      <>
        <Timeline.Badges>
          <Timeline.Badge>Start product</Timeline.Badge>
          <Timeline.Badge size="lg" hidden>
            Spot
          </Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
      <>
        <Timeline.Badges hidden>
          <Timeline.Badge size="lg">Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
      <>
        <Timeline.Title>Fixed price</Timeline.Title>
        <Timeline.Badges>
          <Timeline.Badge size="lg">Spot</Timeline.Badge>
        </Timeline.Badges>
      </>,
    ]);
    const items = itemsIn(0, 0, 1, 2);
    // Each mark centers 11px down, on the Title's 22px line, not on an lg badge's 30px one.
    const leads = items.map((item) => centerY(box(markOf(item))) - box(item).top);
    expect(leads, "each mark's center below its Item's start").toEqual([11, 11, 11]);
    const [shown] = items;
    const off = Math.abs(centerY(box(leadOf(shown))) - centerY(box(markOf(shown))));
    expect(off, "the shown default badge on the mark").toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  it("makes each line of the leading row the lg badge's height when the lg badge wraps onto the second", () => {
    renderContents([
      <>
        <Timeline.Badges style={{ maxWidth: 140 }}>
          <Timeline.Badge>Start product</Timeline.Badge>
          <Timeline.Badge size="lg">Spot price</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const [item] = itemsIn(0, 0);
    const parts = (slot: string): DOMRect[] =>
      [...contentOf(item).querySelectorAll(`[data-slot=${slot}]`)].map(box);
    const [start, spot] = parts("timeline-badge");
    const [first, second] = parts("timeline-badge-line");
    const [lg, short] = [required(spot, "the lg badge"), required(start, "the default badge")];
    expect(lg.top, "the lg badge on the second line").toBeGreaterThanOrEqual(short.bottom);
    const heights = [first?.height, second?.height];
    expect(heights, "both lines the lg badge's height").toEqual([lg.height, lg.height]);
    const off = Math.abs(centerY(short) - centerY(box(markOf(item))));
    expect(off, "the first line's badge on the mark").toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  it("centers a dated Item's date and its leading lg badge on the mark", () => {
    renderThemed(
      <div style={{ width: 480 }}>
        <Timeline.Root>
          <Step opposite={<Timeline.Time date="2026-12-09">9 December</Timeline.Time>}>
            <Timeline.Badges>
              <Timeline.Badge size="lg">Spot</Timeline.Badge>
            </Timeline.Badges>
            <Timeline.Title>Fixed price</Timeline.Title>
          </Step>
        </Timeline.Root>
      </div>
    );
    const [item] = itemsIn(0, 0);
    const time = required(oppositeOf(item).querySelector("time") ?? undefined, "a time");
    const mark = centerY(box(markOf(item)));
    const date = box(time).top + px(getComputedStyle(time).lineHeight) / 2;
    const offs = [date - mark, centerY(box(leadOf(item))) - mark].map(Math.abs);
    expect(
      offs.map((off) => off <= LAYOUT_UNIT),
      "the date and the badge on the mark"
    ).toEqual([true, true]);
  });

  it("keeps a folded alternate Item's mark on its date, 11px down, above a body that leads with an lg badge", () => {
    renderThemed(
      <div style={{ width: 320 }}>
        <Timeline.Root layout="alternate">
          <Step opposite={<Timeline.Time date="2026-12-09">9 December</Timeline.Time>}>
            <Timeline.Badges>
              <Timeline.Badge>Start product</Timeline.Badge>
              <Timeline.Badge size="lg">Spot</Timeline.Badge>
            </Timeline.Badges>
            <Timeline.Title>Fixed price</Timeline.Title>
          </Step>
        </Timeline.Root>
      </div>
    );
    const [item] = itemsIn(0, 0);
    const time = required(oppositeOf(item).querySelector("time") ?? undefined, "a time");
    const mark = centerY(box(markOf(item)));
    expect(mark - box(item).top, "the mark's center below the Item's start").toBe(11);
    const date = box(time).top + px(getComputedStyle(time).lineHeight) / 2;
    expect(Math.abs(date - mark), "the date on the mark").toBeLessThanOrEqual(LAYOUT_UNIT);
    // Below the date the leading row still centers its badges on one another.
    const [start, spot] = [...contentOf(item).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    const off = Math.abs(
      centerY(required(start, "a default badge")) - centerY(required(spot, "an lg badge"))
    );
    expect(off, "the default badge on the lg one").toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  it("keeps a wrapping label's first line on the mark beside an lg badge in the leading row", () => {
    renderContents([
      <>
        <Timeline.Badges>
          <Timeline.Badge style={{ maxWidth: 130 }}>Waiting for supplier confirmation</Timeline.Badge>
          <Timeline.Badge size="lg">Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
      </>,
    ]);
    const [item] = itemsIn(0, 0);
    const label = leadOf(item);
    const lineHeight = px(getComputedStyle(label).lineHeight);
    expect(box(label).height, "the label wraps").toBeGreaterThan(2 * lineHeight);
    expectNear(centerY(firstLine(label)), centerY(box(markOf(item))), "the label's first line on the mark");
  });

  it("sizes a Badges row after the Title by its own badges: the Title's line, or an lg badge's height", () => {
    renderContents([
      <>
        <Timeline.Badges>
          <Timeline.Badge size="lg">Spot</Timeline.Badge>
        </Timeline.Badges>
        <Timeline.Title>Fixed price</Timeline.Title>
        <Timeline.Badges>
          <Timeline.Badge>Bulk</Timeline.Badge>
        </Timeline.Badges>
      </>,
      <>
        <Timeline.Title>Fixed price</Timeline.Title>
        <Timeline.Badges>
          <Timeline.Badge>Bulk</Timeline.Badge>
          <Timeline.Badge size="lg">Spot</Timeline.Badge>
        </Timeline.Badges>
      </>,
      <>
        <Timeline.Title>Fixed price</Timeline.Title>
        <Timeline.Badges>
          <Timeline.Badge>Bulk</Timeline.Badge>
          <Timeline.Badge size="lg" hidden>
            Spot
          </Timeline.Badge>
        </Timeline.Badges>
      </>,
    ]);
    const [tall, after, hidden] = itemsIn(0, 0, 1, 2);
    const lines = (item: HTMLElement): DOMRect[] =>
      [...contentOf(item).querySelectorAll("[data-slot=timeline-badge-line]")].map(box);
    const title = px(getComputedStyle(titleOf(tall)).lineHeight);
    expect(
      lines(tall).map((line) => line.height),
      "the later row on the Title's line"
    ).toEqual([30, title]);
    const [shown] = lines(hidden);
    expect(required(shown, "a shown box").height, "a hidden lg badge adds no height").toBe(title);
    const [bulk, spot] = [...contentOf(after).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    const off = Math.abs(centerY(required(bulk, "a default badge")) - centerY(required(spot, "an lg badge")));
    expect(off, "the default badge on the lg one").toBeLessThanOrEqual(LAYOUT_UNIT);
  });
});
