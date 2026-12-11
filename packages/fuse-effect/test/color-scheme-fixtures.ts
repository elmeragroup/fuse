import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { COLOR_SCHEMES } from "@elmeragroup/fuse-core/theme/color-scheme-types";

import * as FuseColorScheme from "../src/color-scheme";
import { colorSchemeScriptSource } from "../src/theme";
import type { ColorSchemeOptions } from "../src/theme";

/** The storage key the first-paint script and the layer read by default. */
export const STORAGE_KEY = "elmera-color-scheme";

const Scheme = Schema.Literals(COLOR_SCHEMES);

const ReaderProps = Schema.Struct({
  label: Schema.String,
  // What the reader's button sets.
  value: Scheme,
  // A state the reader answers with a `set` from the `update` that receives it.
  answer: Schema.optionalKey(Schema.Struct({ on: Scheme, set: Scheme })),
  // A state on which the reader tells its page to start its own `onChange`.
  tell: Schema.optionalKey(Scheme),
});

/** One reader's props: its label, what its button sets, and the states it answers or tells on. */
export type Reader = typeof ReaderProps.Type;

const ReaderMessage = UiSchema.TaggedEnum({
  // The history the subscription's handler saw when it built the message, so a stale handler shows.
  Changed: { state: FuseColorScheme.State, history: Schema.Array(Schema.String) },
  Pressed: { value: Scheme },
  Ran: { silent: Schema.Boolean },
});

const ReaderEvent = UiSchema.TaggedEnum({ Told: {} });

const entry = ({ colorScheme, resolvedColorScheme }: FuseColorScheme.State) =>
  `${colorScheme}/${resolvedColorScheme ?? "pending"}`;

/**
 * A component that reads the color scheme through `onChange` and sets it through `set`, when its
 * button is pressed or when it receives the state its `answer` names. It prints the last state its
 * Model received as `colorScheme/resolvedColorScheme`, every state it received in order, and how the
 * last `set` ended: `silent` when the command's result was `Component.noop`, `sent` otherwise. It
 * emits `Told` when it receives the state its `tell` names.
 */
export const SchemeReader = Html.component({
  name: "SchemeReader",
  props: ReaderProps,
  model: Schema.Struct({
    state: FuseColorScheme.State,
    history: Schema.Array(Schema.String),
    ran: Schema.Literals(["no", "silent", "sent"]),
  }),
  message: ReaderMessage,
  events: ReaderEvent,
}).make({
  init: () => ({ state: FuseColorScheme.initialState(), history: [], ran: "no" as const }),
  update: {
    Changed: ($, { state, history }) => {
      const next = $.evolve({ state: () => state, history: () => [...history, entry(state)] });
      const told = $.props.tell === state.colorScheme ? next.emit(ReaderEvent.Told()) : next;
      const answer = $.props.answer;
      return answer !== undefined && answer.on === state.colorScheme
        ? told.run(FuseColorScheme.set(answer.set))
        : told;
    },
    Pressed: ($, { value }) =>
      $.evolve({ ran: () => "no" as const }).run(
        Command.map(FuseColorScheme.set(value), (result) =>
          ReaderMessage.Ran({ silent: Component.isNoop(result) })
        )
      ),
    Ran: ($, { silent }) => $.evolve({ ran: () => (silent ? "silent" : "sent") }),
  },
  view: (h, model) =>
    h.div.children(
      h.output.attr("aria-label", `${h.props.label} scheme`).children(entry(model.state)),
      h.output.attr("aria-label", `${h.props.label} history`).children(model.history.join(" ")),
      h.output.attr("aria-label", `${h.props.label} ran`).children(model.ran),
      h.button
        .attr("type", "button")
        .on("click", ReaderMessage.Pressed({ value: h.props.value }))
        .children(`${h.props.label} set`)
    ),
  subscriptions: ({ model }) => [
    FuseColorScheme.onChange((state) => ReaderMessage.Changed({ state, history: model.history })),
  ],
});

const PageMessage = UiSchema.TaggedEnum({
  Told: {},
  Changed: { state: FuseColorScheme.State },
});

/**
 * A page of `SchemeReader`s, one per entry of `readers`. Once a reader emits `Told`, the page starts
 * its own `onChange` and prints every state it received as `parent history`.
 */
export const ReadersPage = Html.component({
  name: "SchemeReadersPage",
  props: Schema.Struct({ readers: Schema.Array(ReaderProps) }),
  model: Schema.Struct({ following: Schema.Boolean, history: Schema.Array(Schema.String) }),
  message: PageMessage,
}).make({
  init: () => ({ following: false, history: [] }),
  update: {
    Told: ($) => $.evolve({ following: () => true }),
    Changed: ($, { state }) => $.evolve({ history: (history) => [...history, entry(state)] }),
  },
  view: (h, model) =>
    h.div.children(
      ...h.props.readers.map((props) =>
        SchemeReader(h, { key: props.label, props, onEmit: { Told: () => PageMessage.Told() } })
      ),
      h.output.attr("aria-label", "parent history").children(model.history.join(" "))
    ),
  subscriptions: ({ model }) =>
    model.following ? [FuseColorScheme.onChange((state) => PageMessage.Changed({ state }))] : [],
});

/** The root's `data-theme`, or `null`. */
export const rootScheme = (root: Document = document): string | null =>
  root.documentElement.getAttribute("data-theme");

/**
 * Runs the first-paint script as an inline `<script>` in `<head>` would, so the root carries what a
 * host's first paint gives the layer.
 *
 * @param options - The script's options, the same ones the case passes the layer.
 */
export function firstPaint(options: ColorSchemeOptions = {}): void {
  const script = document.createElement("script");
  script.textContent = colorSchemeScriptSource(options);
  document.head.append(script);
  script.remove();
}

/** Clears what a case left on the document: the root's scheme, storage and the script's manifest. */
export function resetColorSchemeDocument(): void {
  document.documentElement.removeAttribute("data-theme");
  localStorage.clear();
  Reflect.deleteProperty(globalThis, "__ELMERA_COLOR_SCHEME_BOOTSTRAP__");
}
