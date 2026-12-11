// The two Effect UI behaviors the chart's mounts rely on, pinned so an `effect` upgrade that changes
// either fails here rather than in a chart. Oracles: the plan's inferred gates I1 and I5. `TrackFigure`
// republishes on every render of its owner through an arg whose equivalence never holds (I5), and a
// `beforeCommit` mount's message, sent from its fiber, renders before the next paint (I1).
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";

import { nextFrames } from "../../fuse/test/animation-frames";
import { mountEffect } from "./mount";

/** An arg that differs from itself, so every render of the owner republishes the mount. */
const EveryRender = Schema.Finite.pipe(Schema.overrideToEquivalence(() => () => false));

const ProbeMessage = UiSchema.TaggedEnum({ Ticked: {}, Seen: { tick: Schema.Finite } });

/** How often the probe's mount saw new args after its start. */
let republished = 0;

/** Sends the tick it is republished with from its own fiber, as `TrackFigure` sends a snapshot. */
const Echo = Mount.makeStream(
  "Test.Echo",
  { args: { render: EveryRender, tick: Schema.Finite }, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a decoration builder has no node type, and the echo reads no node
  (_node: unknown, _args, changes) =>
    Stream.callback<typeof ProbeMessage.Type>((queue) =>
      Effect.forkScoped(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            republished += 1;
            Queue.offerUnsafe(queue, ProbeMessage.Seen({ tick: next.tick }));
          })
        )
      )
    )
);

const Probe = Html.component({
  name: "MountContractProbe",
  model: Schema.Struct({ tick: Schema.Finite, seen: Schema.Finite }),
  message: ProbeMessage,
}).make({
  init: () => ({ tick: 0, seen: -1 }),
  update: {
    Ticked: ($) => $.evolve({ tick: (tick) => tick + 1 }),
    // Only a new tick changes the model, so the echo settles.
    Seen: ($, { tick }) => (tick === $.model.seen ? $.model : $.evolve({ seen: () => tick })),
  },
  view: (h, model) =>
    h.div
      .attrs({ id: "probe", "data-seen": String(model.seen) })
      .children(
        h.div.onMount(Echo({ render: 0, tick: model.tick })),
        h.button.attrs({ type: "button", id: "tick" }).on("click", ProbeMessage.Ticked()).children("tick")
      ),
});

describe("the mount contract the chart relies on", () => {
  it("republishes a mount on every render of its owner through an arg that never equals itself", async () => {
    republished = 0;
    mountEffect((container, key) => BrowserHost.mount(Probe, {}, container, { key }));
    await nextFrames(2);
    const before = republished;
    document.querySelector<HTMLButtonElement>("#tick")?.click();
    await nextFrames(2);
    // The tick renders once and the echo's message once more, each with every other arg equal but
    // the tick of the first, and each republishes.
    expect(republished - before).toBeGreaterThanOrEqual(2);
  });

  it("renders a before-commit mount's message before the next paint", async () => {
    mountEffect((container, key) => BrowserHost.mount(Probe, {}, container, { key }));
    await nextFrames(2);
    const probe = document.querySelector("#probe");
    document.querySelector<HTMLButtonElement>("#tick")?.click();
    // A frame callback registered after the press runs before that frame paints.
    const seen = await new Promise<string | null | undefined>((resolve) =>
      requestAnimationFrame(() => resolve(probe?.getAttribute("data-seen")))
    );
    expect(seen).toBe("1");
  });
});
