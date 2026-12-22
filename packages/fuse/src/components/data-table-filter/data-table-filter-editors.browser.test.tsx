/**
 * Browser project. The editors' drafts and the operators every action writes: a draft commits
 * only on an explicit close step, a clear or a remove cancels it, each kind keeps one draft in
 * its positions, IME composition never commits, and every written filter survives the field-aware
 * parse. Expected rows and states are written out by hand from the shared fixture's six rows.
 */
import { createRef, useLayoutEffect, useState } from "react";
import type { ComponentProps, ReactElement } from "react";

import type { ColumnFiltersState, Updater } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import { pollFrames, useFakeTimeouts } from "../../../test/animation-frames";
import { clickHeld, fillHeld } from "../../../test/clock-neutral-input";
import {
  captureActions,
  columnFilters,
  CUSTOMER_NORD,
  focusIs,
  Orders,
  popoverOpen,
  renderCounted,
} from "../../../test/data-table-filter-fixture";
import type { CountedRender } from "../../../test/data-table-filter-fixture";
import { finishMotion } from "../../../test/document-motion";
import { saveFailure } from "../../../test/failure-capture";
import { withLocale } from "../../../test/locale-matrix";
import { inputNamed, renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { DataTableFilter } from "./index";

afterEach(async ({ task }) => {
  await saveFailure(task);
  await finishMotion();
});

/** Status is paid. */
const STATUS_PAID = [{ id: "status", value: { kind: "option", operator: "is", values: ["paid"] } }];

describe("DataTableFilter draft ownership", () => {
  // The typing pause cannot fire unless a test advances the clock, so every write below comes from
  // the exit or the press under test. Animations run on frames, which stay real. Pointer input and
  // typing go through the clock-neutral helpers, since a `userEvent` click or fill advances a fake
  // clock for as long as it runs and could run the pause out.
  beforeEach(() => {
    useFakeTimeouts();
  });

  const { Capture, act } = captureActions();

  /** Renders the fixture under a write counter, with Capture. */
  function renderDrafts(
    initial: ColumnFiltersState,
    bar: ReactElement = <DataTableFilter.Bar />
  ): CountedRender {
    return renderCounted((onColumnFiltersChange) => (
      <Orders initial={initial} onColumnFiltersChange={onColumnFiltersChange}>
        {bar}
        <DataTableFilter.Content />
        <DataTableFilter.ValueContent />
        <Capture />
      </Orders>
    ));
  }

  /** Waits out the overlays' animations, then runs the clock past the typing pause. */
  async function outlast(): Promise<void> {
    await finishMotion();
    await vi.advanceTimersByTimeAsync(1000);
    await finishMotion();
  }

  /** Opens a chip's value popover from its Value, the chip's first button. */
  async function openChip(chip: string, dialog: string): Promise<void> {
    const [value] = page.elementLocator(roleNamed("group", chip)).getByRole("button").elements();
    if (value === undefined) {
      throw new Error(`expected ${chip}'s Value`);
    }
    await clickHeld(value);
    await pollFrames(() => popoverOpen(dialog), true);
    await finishMotion();
  }

  const AMOUNT_RANGE = { id: "amount", value: { kind: "number", operator: "isBetween", values: [120, 950] } };

  it("moves focus into the editor edit() switches an open popover to, as a press on its Value does", async () => {
    renderDrafts([AMOUNT_RANGE, ...CUSTOMER_NORD]);
    await openChip("Customer filter", "Customer");
    await pollFrames(() => focusIs("textbox", "Customer"), true);
    act().edit("amount");
    await pollFrames(() => popoverOpen("Amount"), true);
    await pollFrames(() => focusIs("textbox", "Minimum"), true);
    await finishMotion();
    expect(focusIs("textbox", "Minimum")).toBe(true);
  });

  /** The customer contains `text`. */
  const customer = (text: string): ColumnFiltersState => [
    { id: "customer", value: { kind: "text", operator: "contains", values: [text] } },
  ];

  /**
   * Opens Customer's popover under a host that takes a write only when the test says so, as one
   * does that applies filters in a transition or from the URL.
   */
  async function openLateCustomer() {
    const waiting: Array<() => void> = [];
    let write: (next: Updater<ColumnFiltersState>) => void = () => undefined;
    function Host(): ReactElement {
      const [filters, setFilters] = useState(CUSTOMER_NORD);
      write = setFilters;
      return (
        <Orders
          initial={CUSTOMER_NORD}
          hostFilters={filters}
          onColumnFiltersChange={(updater) => {
            waiting.push(() => {
              setFilters(updater);
            });
          }}>
          <DataTableFilter.Bar />
          <DataTableFilter.ValueContent />
          <Capture />
        </Orders>
      );
    }
    renderThemed(withLocale("en-US", <Host />));
    await openChip("Customer filter", "Customer");
    return {
      waiting,
      /** Applies the oldest write still waiting. */
      takeOne: () => waiting.shift()?.(),
      write: (next: ColumnFiltersState) => {
        write(next);
      },
    };
  }

  it("keeps newer text when the host applies the editor's earlier write late, and takes a filter from elsewhere", async () => {
    const { waiting, takeOne, write } = await openLateCustomer();
    await fillHeld(inputNamed("Customer"), "fjell");
    await vi.advanceTimersByTimeAsync(300);
    expect(waiting).toHaveLength(1);
    await fillHeld(inputNamed("Customer"), "fjellstue");
    takeOne();
    await pollFrames(columnFilters, customer("fjell"));
    expect(inputNamed("Customer").value).toBe("fjellstue");

    await vi.advanceTimersByTimeAsync(300);
    expect(waiting).toHaveLength(1);
    takeOne();
    await pollFrames(columnFilters, customer("fjellstue"));
    // The editor wrote this text before, but the table has shown that write, so this is a new one.
    write(customer("fjell"));
    await pollFrames(() => inputNamed("Customer").value, "fjell");
  });

  it("applies text typed back to the applied filter while the host still holds the write between", async () => {
    const { waiting, takeOne } = await openLateCustomer();
    await fillHeld(inputNamed("Customer"), "fjell");
    await vi.advanceTimersByTimeAsync(300);
    await fillHeld(inputNamed("Customer"), "nord");
    act().close();
    await pollFrames(() => popoverOpen("Customer"), false);
    expect(waiting).toHaveLength(2);
    takeOne();
    await pollFrames(columnFilters, customer("fjell"));
    takeOne();
    await pollFrames(columnFilters, CUSTOMER_NORD);
  });

  /** Opens Customer's popover in a fixture with the given bar and types unapplied text. */
  async function draftWithBar(bar: ReactElement): Promise<CountedRender> {
    const counted = renderDrafts([...CUSTOMER_NORD, ...STATUS_PAID], bar);
    await clickHeld(roleNamed("button", "“nord”"));
    await pollFrames(() => focusIs("textbox", "Customer"), true);
    await finishMotion();
    await fillHeld(inputNamed("Customer"), "aurora");
    return counted;
  }

  // A press on a disabled Remove or Clear is a press on nothing that acts. It dismisses the popover
  // as any outside press does, which applies the typed text in one write, and every filter stays.
  // The same text after a press on another chip's field name, which does nothing, is the oracle.
  const DISMISSED = [
    { id: "customer", value: { kind: "text", operator: "contains", values: ["aurora"] } },
    ...STATUS_PAID,
  ];

  /** The default bar, written out with props on its Bar, each Chip, each Remove and Clear. */
  function barDisabling(parts: {
    readonly bar?: boolean;
    readonly chip?: boolean;
    readonly remove?: ComponentProps<typeof DataTableFilter.Remove>;
    readonly clear?: boolean;
  }): ReactElement {
    return (
      <DataTableFilter.Bar disabled={parts.bar}>
        <DataTableFilter.Trigger />
        <DataTableFilter.Chips>
          <DataTableFilter.Chip disabled={parts.chip}>
            <DataTableFilter.Subject />
            <DataTableFilter.Operator />
            <DataTableFilter.Value />
            <DataTableFilter.Remove {...parts.remove} />
          </DataTableFilter.Chip>
        </DataTableFilter.Chips>
        <DataTableFilter.Clear disabled={parts.clear} />
      </DataTableFilter.Bar>
    );
  }

  /**
   * Opens Customer's popover with an enabled bar, types unapplied text, then disables the parts,
   * since a disabled Chip or Bar disables the Value that opens the popover too.
   */
  async function draftThenDisable(
    parts: Parameters<typeof barDisabling>[0],
    press: string
  ): Promise<CountedRender> {
    const disable = createRef<() => void>();
    function Switchable(): ReactElement {
      const [disabled, setDisabled] = useState(false);
      useLayoutEffect(() => {
        disable.current = () => {
          setDisabled(true);
        };
      });
      return barDisabling(disabled ? parts : {});
    }
    const counted = await draftWithBar(<Switchable />);
    disable.current?.();
    await pollFrames(() => roleNamed("button", press).getAttribute("aria-disabled"), "true");
    return counted;
  }

  const DISABLED_PRESSES: readonly (readonly [
    name: string,
    parts: Parameters<typeof barDisabling>[0],
    press: string,
  ])[] = [
    ["a disabled Remove", { remove: { disabled: true } }, "Remove Customer filter"],
    [
      "a disabled span Remove",
      { remove: { disabled: true, nativeButton: false, render: <span /> } },
      "Remove Customer filter",
    ],
    ["a disabled Clear", { clear: true }, "Clear filters"],
    ["a Remove the Chip disables", { chip: true }, "Remove Customer filter"],
    ["a Remove the Bar disables", { bar: true }, "Remove Customer filter"],
  ];

  for (const [name, parts, press] of DISABLED_PRESSES) {
    it(`applies the typed text and keeps every filter on a press on ${name}`, async () => {
      const { writes } = await draftThenDisable(parts, press);
      expect(popoverOpen("Customer")).toBe(true);
      // The typing pause has not run out, so nothing is applied before the press.
      expect(writes()).toBe(0);
      await clickHeld(roleNamed("button", press));
      await finishMotion();
      await pollFrames(() => popoverOpen("Customer"), false);
      await outlast();
      expect(writes()).toBe(1);
      expect(columnFilters()).toEqual(DISMISSED);
    });
  }
});
