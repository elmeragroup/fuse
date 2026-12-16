// A Fuse layer that runs the consumer's view inside a kit view fails in the view's place, so each
// layer takes the kit call's `fallback` and `onFailure`. `fuse/no-effect-unforwarded-failure` checks
// the calls a kit call's `view` draws, each helper's call included, but not the layers inside a
// helper. Each row proves the innermost forward in its component's stack. The consumer's fallback
// shows, and its `onFailure` runs once. Only the innermost layer runs the consumer's view, so a row
// stays green when an outer layer drops its forward.
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as TestHost from "effect/ui/testing/TestHost";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";
import { expect, it } from "vitest";

import { makeCombobox } from "../src/combobox";
import { DropdownMenu } from "../src/dropdown-menu";
import { Popover } from "../src/popover";
import { RangeCalendar } from "../src/range-calendar";
import { makeSelect } from "../src/select";

const Message = UiSchema.TaggedEnum({ Broke: {}, Failed: {} });
type Message = typeof Message.Type;

/** What the consumer passes every row: its fallback, its `onFailure`, and a body that throws once broken. */
type Consumer = {
  readonly fallback: () => View.Content<Message, never>;
  readonly onFailure: () => Message;
  readonly body: () => View.Content<Message, never>;
};

const Fruit = Schema.Literals(["apple", "pear"]);
const items = [
  { value: "apple" as const, label: "Apple" },
  { value: "pear" as const, label: "Pear" },
];
const Select = makeSelect({ value: Fruit });
const Combobox = makeCombobox({ value: Fruit });
const day = DateTime.makeUnsafe("2026-12-16T00:00:00Z");

/** One component per row, drawn with the consumer's pair and a view that returns its body. */
const rows: ReadonlyArray<{
  readonly name: string;
  readonly draw: (h: Html.H<Message>, consumer: Consumer) => View.Content<Message, never>;
}> = [
  {
    name: "Select, through its positioner, page keys, still-pointer guard and scroll edges",
    draw: (h, { body, ...pair }) =>
      Select(h, { props: { open: true, value: null, items }, ...pair, view: () => body() }),
  },
  {
    name: "Combobox, through `withListOwners`",
    draw: (h, { body, ...pair }) =>
      Combobox(h, { props: { open: true, value: null, inputValue: "", items }, ...pair, view: () => body() }),
  },
  {
    name: "DropdownMenu, through `menuFrame`",
    draw: (h, { body, ...pair }) =>
      DropdownMenu(h, { props: { open: true, items: [] }, ...pair, view: () => body() }),
  },
  {
    name: "Popover, through `popoverFrame`",
    draw: (h, { body, ...pair }) => Popover(h, { props: { open: true }, ...pair, view: () => body() }),
  },
  {
    name: "RangeCalendar, through `rangeCalendarView`",
    draw: (h, { body, ...pair }) =>
      RangeCalendar(h, { props: { value: null, today: day, month: day }, ...pair, view: () => body() }),
  },
];

let serial = 0;

it.each(rows)(
  "shows the consumer's fallback and sends `onFailure` once when the view of $name throws",
  ({ draw }) => {
    const Host = Html.component({
      name: `FailureBoundaryHost${serial++}`,
      model: Schema.Struct({ broken: Schema.Boolean, failures: Schema.Finite }),
      message: Message,
    }).make({
      init: () => ({ broken: false, failures: 0 }),
      update: {
        Broke: ($) => $.evolve({ broken: true }),
        Failed: ($) => $.evolve({ failures: (failures) => failures + 1 }),
      },
      view: (h, model) =>
        draw(h, {
          fallback: () => h.p.children("The view failed"),
          onFailure: () => Message.Failed(),
          body: () => {
            if (model.broken) throw new Error("The consumer's view broke");
            return h.span.children("Body");
          },
        }),
    });
    return Effect.gen(function* () {
      const root = yield* TestHost.mount(Host, {});
      yield* TestHost.settle;
      expect({ text: root.text(), failures: root.model()?.failures }).toEqual({ text: "Body", failures: 0 });

      root.send(Message.Broke());
      // A failure no fallback or `onFailure` handles fails the settle, so the row reports it here.
      const unhandled = yield* TestHost.settle.pipe(
        Effect.as<ReadonlyArray<string>>([]),
        Effect.catchTag("ChildFailed", (error) =>
          Effect.succeed(error.failures.map((failure) => failure.path))
        )
      );
      expect({ text: root.text(), failures: root.model()?.failures, unhandled }).toEqual({
        text: "The view failed",
        failures: 1,
        unhandled: [],
      });
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer()), Effect.runPromise);
  }
);
