import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

/*
 * A press on a link or button that sends the consumer's message from a layer of Fuse's own, so a
 * `click` handler the consumer sets on the same element runs as well. A part's handler sends its
 * owner's messages, so the relay's `Pressed` carries the consumer's message to its `update`, which
 * emits it to the consumer's view. The message is resolved once, by the click that sends it, so a
 * redraw between the click and the emit cannot change it.
 */

/** The relay's message: a press, with the consumer's message it resolved. */
const RelayMessage = UiSchema.TaggedEnum({ Pressed: { message: Schema.Unknown } });

/** A message of the relay. */
type RelayMessage = typeof RelayMessage.Type;

/** The relay's event: the consumer's message, for its `onEmit`. */
const RelayEvents = UiSchema.TaggedEnum({ Relayed: { message: Schema.Unknown } });

/** What a press reads of its click: the button and the modifier keys. */
export type PressClick = Html.PointerPayload;

/** How a relay handles its clicks. */
export type PressRelaySettings = {
  /**
   * Whether a click that sends a message cancels the browser's default, such as following a link.
   * A click that sends nothing keeps it.
   */
  readonly preventDefault: boolean;
};

/**
 * Makes a press relay for one public component, such as Pagination: a headless component whose
 * `press` part sends what its `send` returns for a click. Each component makes its own at module
 * scope, so two drawn side by side are told apart by their names.
 *
 * @param name - The public component's name, such as `"Pagination"`.
 * @param settings - Whether a sending click cancels the browser's default.
 * @returns The relay.
 */
export const makePressRelay = (name: string, settings: PressRelaySettings) =>
  Html.component({
    name: `Fuse${name}Presses`,
    model: Schema.Struct({}),
    message: RelayMessage,
    events: RelayEvents,
  }).make({
    init: () => ({}),
    update: { Pressed: ($, { message }) => $.emit(RelayEvents.Relayed({ message })) },
    parts: (p) => ({
      press: p.part(["a", "button"], (b, send: (click: PressClick) => RelayMessage | undefined) =>
        b.on("click", send, { preventDefault: settings.preventDefault })
      ),
    }),
  });

/** A relay that `makePressRelay` makes. */
export type PressRelay = ReturnType<typeof makePressRelay>;

/**
 * The `press` part a relay hands its view, typed by the consumer's message: it puts the press on
 * the builder, and `send` returns the message a click sends, or `undefined` to send nothing.
 *
 * @template Msg - The consumer's message.
 */
export type Press<Msg> = <B extends View.PartTarget<"a" | "button">>(
  element: B,
  send: (click: PressClick) => Msg | undefined
) => ReturnType<B["attr"]>;

/** Options for `relayPresses`. */
export type RelayPressesOptions<Msg, RV> = {
  /** The relay's key among its siblings. */
  readonly key?: string | undefined;
  /** Draws the view with the `press` part. */
  readonly view: (press: Press<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Draws `view` under `relay`, whose presses send the consumer's messages.
 *
 * @template Msg - The consumer's message.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param relay - The component's own relay.
 * @param options - The key and the view.
 * @returns The relay, which draws the view.
 */
export const relayPresses = <Msg, RV = never>(
  h: Html.H<Msg>,
  relay: PressRelay,
  options: RelayPressesOptions<Msg, RV>
) =>
  relay<Msg, RV>(h, {
    key: options.key,
    onEmit: {
      // SAFETY: `Pressed` carries only what a `send` of `Press<Msg>` returned, and this relay's view
      // is the only one that hands out its `press`, so every relayed message is a `Msg`. The schema
      // types it `unknown` because the relay is made once at module scope, for any message type.
      // oxlint-disable-next-line fuse/no-effect-type-assertion -- SAFETY: module-scope relay carries `Msg` through `Schema.Unknown`.
      Relayed: ({ message }) => message as Msg,
    },
    view: (parts) =>
      options.view((element, send) =>
        parts.press(element, (click) => {
          const message = send(click);
          return message === undefined ? undefined : RelayMessage.Pressed({ message });
        })
      ),
  });
