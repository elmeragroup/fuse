/**
 * The behavior Fuse's DatePicker adds around the kit's `DatePicker`, as a headless component that
 * owns the kit picker and the picker keys: the presets, the month the popup opens on, closing a
 * picker disabled while open or on Escape in a shadow root, and focus back on the trigger when a
 * popup in a shadow root closes.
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
import * as Dismissal from "effect/ui/kit/Dismissal";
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

import { TrackValidity } from "./date-validity";
import type { OnEmit } from "./picker-keys";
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
  Dismissed: { reason: DismissReason },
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
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  /** The elements outside the popup that count as inside the picker: its input and its trigger. */
  inside: Schema.String,
});

/**
 * Asks to close an open picker on the gestures the kit's picker misses. The kit's picker takes
 * Escape inside it, a primary press outside it and focus moving out of it, and drops each while
 * disabled; its Escape listener on the document sees the host as the target of a key pressed in a
 * shadow root, which it counts as outside. So this mount takes those gestures while the picker is
 * open and disabled. `TrackPickerEscape` takes Escape where the kit's picker misses it.
 *
 * Outside a shadow root, an event inside it targets the host, and a closed root hides its nodes
 * from the event's path. So each root node from the popup's out to its document listens, as React
 * Fuse's range calendar listens for an outside press: an outer one leaves an event whose path
 * passes the next root's host to that root, whose listener runs later in the same capture pass and
 * sees the whole path.
 *
 * One Escape stays here: Escape inside a disabled picker outside a shadow root, which the kit's
 * picker cancels in the document's capture phase, before the dismissal stack sees it. The
 * document's listener for it is on the window, ahead of the kit picker's.
 */
const TrackPickerDismissal = Mount.makeStream(
  "Fuse.DatePicker.Dismissal",
  { args: DismissalArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (popup: unknown, args, changes) => {
    if (!isHTMLElement(popup)) return Stream.empty;
    let latest = args;
    const document = popup.ownerDocument;
    const shadowed = isShadowRoot(popup.getRootNode());
    const requests = Stream.callback<typeof DismissReason.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          const inside = (path: ReadonlyArray<EventTarget>) =>
            path.some(
              (node) =>
                node === popup || (isElement(node) && latest.inside !== "" && node.matches(latest.inside))
            );
          const handlers = {
            keydown: (event: Event, path: ReadonlyArray<EventTarget>) => {
              if (!isKeyboardEvent(event, popup) || event.key !== "Escape" || shadowed) return;
              if (event.defaultPrevented || event.isComposing || !inside(path)) return;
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
                  if (!latest.open || !latest.disabled) return;
                  const path = event.composedPath();
                  // Through the next root's host: that root's listener decides.
                  if (innerHost !== undefined && path.includes(innerHost)) return;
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
    const settings = Stream.concat(Stream.make(args), changes).pipe(
      Stream.tap((next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(requests, Stream.drain(settings));
  }
);

const EscapeArgs = Schema.Struct({
  disabled: Schema.Boolean,
  /** The elements outside the popup that count as inside the picker: its input and its trigger. */
  inside: Schema.String,
});

/**
 * Asks to close an open picker on the Escape the kit's picker misses: Escape while the picker is
 * disabled, and Escape in a shadow root, where the kit's listener on the document sees the host as
 * the target. The picker draws this mount while it is open, so the picker joins the kit's
 * dismissal stack as it opens, as the kit's overlays join: an overlay opened above it, such as a
 * tooltip, takes Escape first, and one opened before it takes Escape after it. Disabling the open
 * picker changes only what its layer takes.
 *
 * The layer takes an Escape pressed with focus in the picker, read in the popup's own root, or on
 * no control, where disabling the focused control leaves it, and leaves any other Escape to the
 * layer below. Focus moving out of the picker closes it, so a disabled picker's layer takes any
 * Escape.
 */
const TrackPickerEscape = Mount.makeStream(
  "Fuse.DatePicker.Escape",
  { args: EscapeArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (popup: unknown, args, changes) => {
    if (!isHTMLElement(popup)) return Stream.empty;
    const root = popup.getRootNode();
    let latest = args;
    const takes = (): boolean => {
      if (latest.disabled) return true;
      if (!isShadowRoot(root)) return false;
      const focused = root.activeElement;
      if (focused === null) {
        const outer = popup.ownerDocument.activeElement;
        return outer === null || outer === popup.ownerDocument.body;
      }
      return popup.contains(focused) || (latest.inside !== "" && focused.matches(latest.inside));
    };
    // The kit reads a layer's `reasons` from its args as each event picks its layer, so a getter
    // reads focus then, and an Escape the picker refuses goes to the layer below. The layer joins
    // once, so it keeps its place in the stack.
    const accepted: Dismissal.TrackDismissalArgs = {
      get reasons() {
        return takes() ? ["escape-key" as const] : [];
      },
    };
    const settings = changes.pipe(
      Stream.tap((next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(
      Dismissal.trackDismissal(popup, accepted).pipe(Stream.map(() => "escape-key" as const)),
      Stream.drain(settings)
    );
  }
);

const RestoreArgs = Schema.Struct({
  open: Schema.Boolean,
  /** The elements outside the popup that count as inside the picker: its input and its trigger. */
  inside: Schema.String,
});

/**
 * Moves focus to the trigger when a popup in a shadow root closes with focus inside it. The kit's
 * picker does so through the document, where an element focused in a shadow root shows as the
 * host, so it never finds focus in the popup. This mount reads the popup's own root, before the
 * host commits the close and the browser drops focus from the hidden popup. The trigger is the
 * element `inside` selects that carries the kit's `data-date-picker-trigger`.
 */
const RestorePickerFocus = Mount.makeStream(
  "Fuse.DatePicker.RestoreFocus",
  { args: RestoreArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (popup: unknown, args, changes) => {
    if (!isHTMLElement(popup)) return Stream.empty;
    let open = args.open;
    return changes.pipe(
      Stream.tap((next) =>
        Effect.sync(() => {
          const closing = open && !next.open;
          open = next.open;
          const root = popup.getRootNode();
          if (!closing || !isShadowRoot(root) || next.inside === "") return;
          const focused = root.activeElement;
          if (focused === null || !popup.contains(focused)) return;
          const trigger = [...root.querySelectorAll(next.inside)].find((element) =>
            element.hasAttribute("data-date-picker-trigger")
          );
          if (isHTMLElement(trigger)) trigger.focus({ preventScroll: true });
        })
      ),
      Stream.drain
    );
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
    Dismissed: ($, { reason }) => ($.props.open ? closing($, reason) : $.model),
  },
  parts: (p) => {
    const { props } = p;
    const validity = p.part((b, message: string) => b.onMount(TrackValidity({ message, focusTo: "" })));
    const dismissal = p.part((b, inside: string) =>
      b.onMount(
        TrackPickerDismissal({ open: props.open, disabled: props.disabled === true, inside }).pipe(
          Mount.map((reason) => DatePickerCoreMessage.Dismissed({ reason }))
        )
      )
    );
    const escape = p.part((b, inside: string) =>
      props.open
        ? b.onMount(
            TrackPickerEscape({ disabled: props.disabled === true, inside }).pipe(
              Mount.map((reason) => DatePickerCoreMessage.Dismissed({ reason }))
            )
          )
        : b
    );
    const restoreFocus = p.part((b, inside: string) =>
      b.onMount(RestorePickerFocus({ open: props.open, inside }))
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
             * Asks to close on the gestures the kit's picker misses: while the picker is open and
             * disabled, and Escape in a shadow root. It also moves focus back to the trigger when
             * the popup closes in a shadow root. It goes on the kit's popup, and `inside` selects
             * the input and the trigger.
             */
            dismissal: <B extends View.PartTarget<"div">>(
              element: B,
              inside: string
            ): ReturnType<B["attr"]> => dismissal(escape(restoreFocus(element, inside), inside), inside),
            /** The input, with `message` as its custom validity, `""` while valid. */
            validity: <B extends View.PartTarget<"input">>(
              element: B,
              message: string
            ): ReturnType<B["attr"]> => validity(element, message),
          }),
        }),
    });
  },
});

/**
 * The core's parts: the kit picker's, the picker keys, the dismissal the kit's picker misses, and
 * the input's custom validity.
 */
export type DatePickerCoreParts = Component.Headless.Parts<typeof KitDatePicker> & {
  readonly keys: Component.Headless.Parts<typeof PickerKeys>;
  readonly dismissal: <B extends View.PartTarget<"div">>(element: B, inside: string) => ReturnType<B["attr"]>;
  readonly validity: <B extends View.PartTarget<"input">>(
    element: B,
    message: string
  ) => ReturnType<B["attr"]>;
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
    readonly onEmit: OnEmit<DatePickerCoreEvents, Msg>;
    readonly view: (parts: DatePickerCoreParts) => View.Content<NoInfer<Msg>, RV>;
  }
): ReturnType<typeof KitDatePicker<Msg, RV, RF>> => DatePickerCore(h, options);
