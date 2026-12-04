/**
 * The behavior Fuse's DatePicker adds around the kit's `DatePicker`, as a headless component that
 * owns the kit picker and the picker keys: the presets, the month the popup opens on, and closing a
 * picker disabled while open.
 */
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DatePicker as KitDatePicker } from "effect/ui/kit";
import { DatePickerChangeReason, DatePickerProps } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import {
  isElement,
  isHTMLElement,
  isKeyboardEvent,
  isPointerEvent,
  isShadowRoot,
  rootNodeChain,
} from "@elmeragroup/fuse-core/dom/dom-node";

import { PickerKeys } from "./picker-keys";

/** Why a Fuse date picker asks to open or close: the kit's reasons, and `"keyboard"` for Alt+ArrowDown. */
const ChangeReason = Schema.Literals([...DatePickerChangeReason.literals, "keyboard"]);

/** What the core emits: the kit's events, with `RequestedOpen` also for Alt+ArrowDown. */
export const DatePickerCoreEvents = UiSchema.TaggedEnum({
  Picked: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedOpen: { reason: ChangeReason },
  RequestedClose: { reason: DatePickerChangeReason },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

/** What the core emits. */
export type DatePickerCoreEvents = typeof DatePickerCoreEvents.Type;

const DismissReason = Schema.Literals(["escape-key", "outside-press", "focus-out"]);

const DatePickerCoreMessage = UiSchema.TaggedEnum({
  PickedKit: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedKitOpen: { reason: DatePickerChangeReason },
  RequestedKitClose: { reason: DatePickerChangeReason },
  RequestedKitMonth: { month: Schema.DateTimeUtc },
  PressedOpenKey: {},
  PressedPreset: { value: Schema.String },
  DismissedDisabled: { reason: DismissReason },
});

const DatePickerCoreModel = Schema.Struct({});

type DatePickerCoreUpdate = Component.Update<
  typeof DatePickerCoreModel.Type,
  typeof DatePickerCoreMessage.Type,
  DatePickerCoreEvents,
  DatePickerProps
>;

/**
 * The request for the calendar to show `day` when its shown months do not hold it, as the kit asks
 * after a typed date or a day picked in a neighboring month.
 *
 * @param props - The picker's props.
 * @param day - The day, or `null`.
 * @returns The request, or `null` while the day shows or there is none.
 */
const monthFor = (props: DatePickerProps, day: DateTime.DateTime | null): DatePickerCoreEvents | null => {
  if (day === null) return null;
  const date = DateTime.removeTime(day);
  const first = DateTime.startOf(DateTime.removeTime(props.month), "month");
  const end = DateTime.add(first, { months: props.months ?? 1 });
  const shown = !DateTime.isLessThan(date, first) && DateTime.isLessThan(date, end);
  return shown ? null : DatePickerCoreEvents.RequestedMonth({ month: DateTime.startOf(date, "month") });
};

/**
 * Asks to close, then for the value's month when the calendar has paged away from it, so the popup
 * opens on the value, as React Fuse's does. The month changes while the popup is closed: asked
 * together with an open, it moves the kit's calendar after the kit focused a day of the old month,
 * and focus falls to the body.
 */
const closing = ($: DatePickerCoreUpdate, reason: DatePickerChangeReason) => {
  const close = $.emit(DatePickerCoreEvents.RequestedClose({ reason }));
  // A day press closes with the new day's `Picked`, after which the kit asked for its month.
  const month = reason === "day-press" ? null : monthFor($.props, $.props.value);
  return month === null ? close : close.emit(month);
};

const DismissalArgs = Schema.Struct({
  /** Whether the picker is open and disabled, the state the kit's picker leaves undismissable. */
  active: Schema.Boolean,
  /** The elements outside the popup that count as inside the picker: its input and its trigger. */
  inside: Schema.String,
});

/**
 * Asks to close an open picker that became disabled, on Escape inside it or with focus on no
 * control, a primary press outside it, or focus moving out of it, as the kit's picker does while
 * enabled. The kit's picker takes the same gestures and drops them while disabled.
 *
 * Outside a shadow root, an event inside it targets the host, and a closed root hides its nodes
 * from the event's path. So each root node from the popup's out to its document listens, as React
 * Fuse's range calendar listens for an outside press: an outer one leaves an event whose path
 * passes the next root's host to that root, whose listener runs later in the same capture pass and
 * sees the whole path. The document's Escape listener is on the window, ahead of the kit picker's,
 * which cancels the key in the document's capture phase.
 */
const TrackDisabledDismissal = Mount.makeStream(
  "Fuse.DatePicker.DisabledDismissal",
  { args: DismissalArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (popup: unknown, args, changes) => {
    if (!isHTMLElement(popup)) return Stream.empty;
    let latest = args;
    const requests = Stream.callback<typeof DismissReason.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          const document = popup.ownerDocument;
          const inside = (path: ReadonlyArray<EventTarget>) =>
            path.some(
              (node) =>
                node === popup || (isElement(node) && latest.inside !== "" && node.matches(latest.inside))
            );
          // Disabling the picker disables the control that held focus, and the browser moves focus
          // to the body, so Escape there still belongs to the picker.
          const unfocused = (target: EventTarget | null) =>
            target === document.body || target === document.documentElement;
          const handlers = {
            keydown: (event: Event, path: ReadonlyArray<EventTarget>) => {
              if (!isKeyboardEvent(event, popup) || event.key !== "Escape") return;
              if (event.defaultPrevented || event.isComposing) return;
              if (!inside(path) && !unfocused(event.target)) return;
              event.preventDefault();
              Queue.offerUnsafe(queue, "escape-key");
            },
            pointerdown: (event: Event, path: ReadonlyArray<EventTarget>) => {
              if (!isPointerEvent(event, popup) || event.button !== 0 || !event.isPrimary) return;
              if (!inside(path)) Queue.offerUnsafe(queue, "outside-press");
            },
            focusin: (_event: Event, path: ReadonlyArray<EventTarget>) => {
              if (!inside(path)) Queue.offerUnsafe(queue, "focus-out");
            },
          };
          for (const { root, innerHost } of rootNodeChain(popup)) {
            for (const [type, handle] of Object.entries(handlers)) {
              const at = type === "keydown" && !isShadowRoot(root) ? (document.defaultView ?? root) : root;
              at.addEventListener(
                type,
                (event) => {
                  const path = event.composedPath();
                  // Through the next root's host: that root's listener decides.
                  if (!latest.active || (innerHost !== undefined && path.includes(innerHost))) return;
                  handle(event, path);
                },
                { capture: true, signal: controller.signal }
              );
            }
          }
          return controller;
        }),
        (controller) => Effect.sync(() => controller.abort())
      )
    );
    const follow = Stream.drain(
      Stream.tap(changes, (next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(requests, follow);
  }
);

/**
 * The core of Fuse's DatePicker: the kit's picker, with the picker keys and the presets. It emits
 * the kit's events, and also `RequestedMonth` when the popup opens, or a preset picks a day, outside
 * the shown months, so the popup shows the value's month, as React Fuse's popup does.
 */
const DatePickerCore = Html.component({
  name: "FuseDatePicker",
  props: DatePickerProps,
  model: DatePickerCoreModel,
  message: DatePickerCoreMessage,
  events: DatePickerCoreEvents,
  restore: false,
}).make({
  init: () => ({}),
  update: {
    PickedKit: ($, { date }) => $.emit(DatePickerCoreEvents.Picked({ date })),
    RequestedKitOpen: ($, { reason }) => $.emit(DatePickerCoreEvents.RequestedOpen({ reason })),
    RequestedKitClose: ($, { reason }) => closing($, reason),
    RequestedKitMonth: ($, { month }) => $.emit(DatePickerCoreEvents.RequestedMonth({ month })),
    PressedOpenKey: ($) => $.emit(DatePickerCoreEvents.RequestedOpen({ reason: "keyboard" })),
    PressedPreset: ($, { value }) => {
      const date = DateTime.makeUnsafe(`${value}T00:00:00Z`);
      const picked = $.emit(DatePickerCoreEvents.Picked({ date }));
      const month = monthFor($.props, date);
      return month === null ? picked : picked.emit(month);
    },
    DismissedDisabled: ($, { reason }) =>
      $.props.open && $.props.disabled === true ? closing($, reason) : $.model,
  },
  parts: (p) => {
    const { props } = p;
    const active = props.open && props.disabled === true;
    const dismissal = p.part((b, inside: string) =>
      b.onMount(
        TrackDisabledDismissal({ active, inside }).pipe(
          Mount.map((reason) => DatePickerCoreMessage.DismissedDisabled({ reason }))
        )
      )
    );
    return p.child(KitDatePicker, {
      props,
      onEmit: {
        Picked: ({ date }) => DatePickerCoreMessage.PickedKit({ date }),
        RequestedOpen: ({ reason }) => DatePickerCoreMessage.RequestedKitOpen({ reason }),
        RequestedClose: ({ reason }) => DatePickerCoreMessage.RequestedKitClose({ reason }),
        RequestedMonth: ({ month }) => DatePickerCoreMessage.RequestedKitMonth({ month }),
      },
      parts: (picker) =>
        p.child(PickerKeys, {
          props: { open: props.open, disabled: props.disabled === true, readOnly: props.readOnly === true },
          onEmit: {
            RequestedOpen: () => DatePickerCoreMessage.PressedOpenKey(),
            PressedPreset: ({ value }) => DatePickerCoreMessage.PressedPreset({ value }),
          },
          parts: (keys) => ({
            ...picker,
            keys,
            /**
             * Asks to close while the picker is open and disabled. It goes on the kit's popup, and
             * `inside` selects the input and the trigger.
             */
            dismissal: <B extends View.PartTarget<"div">>(
              element: B,
              inside: string
            ): ReturnType<B["attr"]> => dismissal(element, inside),
          }),
        }),
    });
  },
});

/** The core's parts: the kit picker's, the picker keys, and the disabled picker's dismissal. */
export type DatePickerCoreParts = Component.Headless.Parts<typeof KitDatePicker> & {
  readonly keys: Component.Headless.Parts<typeof PickerKeys>;
  readonly dismissal: <B extends View.PartTarget<"div">>(element: B, inside: string) => ReturnType<B["attr"]>;
};

/**
 * Draws the core: the consumer's `view` over its parts. Typed from the kit's public types, so the
 * module's declarations name none of the kit's private modules.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit call's options, with the core's events and parts.
 * @returns The core's content.
 */
export const datePickerCore = <Msg, RV, RF>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitDatePicker<Msg, RV, RF>>[1], "props" | "view" | "onEmit"> & {
    readonly props: DatePickerProps;
    readonly onEmit: (event: DatePickerCoreEvents) => Msg | undefined;
    readonly view: (parts: DatePickerCoreParts) => View.Content<NoInfer<Msg>, RV>;
  }
): ReturnType<typeof KitDatePicker<Msg, RV, RF>> => DatePickerCore(h, options);
