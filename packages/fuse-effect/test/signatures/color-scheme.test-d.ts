import type * as Command from "effect/ui/Command";
import type * as Component from "effect/ui/Component";
import type * as Subscription from "effect/ui/Subscription";

import type * as FuseColorScheme from "../../src/color-scheme";
import type { Exactly } from "./same-signature";

type Changed = { readonly _tag: "Changed" };

// A component that reads the scheme through `onChange` and sets it through `set` requires nothing
// more, so it mounts, renders on the server and runs under test without the layer, which only a
// client entry provides. Oracle: the kit's `HtmlSubscription.onMediaQuery`, whose subscription
// requires nothing.
export const colorSchemeAddsNoRequirement: [
  Exactly<Subscription.Requirements<ReturnType<typeof FuseColorScheme.onChange<Changed>>>, never>,
  Exactly<Command.Requirements<ReturnType<typeof FuseColorScheme.set>>, never>,
] = [true, true];

// `set` sends no message of its own: its result is `Component.noop`, and the new state reaches a
// component only through `onChange`. Oracle: the contract's one source of state.
export const setSendsNoMessage: Exactly<
  Command.Message<ReturnType<typeof FuseColorScheme.set>>,
  Component.Noop
> = true;
