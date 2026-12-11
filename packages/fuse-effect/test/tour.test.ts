import type * as Component from "effect/ui/Component";
import { expect, it } from "vitest";

import { defineTour, initialTourSession, Tour } from "../src/tour";
import type { TourEvent, TourEvents, TourProps } from "../src/tour";

it.each(["ReadRecords", "Evaluated"])(
  "skips a fully checked tour without announcing a run when %s arrives first",
  (first) => {
    const tour = defineTour({ id: "setup", steps: ["meter", "payment"] });
    const collected: ReadonlyArray<Component.Shared.Report<typeof Tour>> = [
      { reader: "setup", tour, candidate: true, delayMs: 0 },
    ];
    const records = { setup: { v: 1, at: 1, done: ["meter", "payment"] } };
    const read = { _tag: "ReadRecords", records, now: 2 } as const;
    const evaluate = { _tag: "Evaluated", now: 2 } as const;
    type Owner = Component.Members<
      string,
      TourProps,
      typeof Tour.model.Type,
      typeof Tour.message.Type,
      TourEvents
    >;
    // SAFETY: Headless erases the model and the host's collected argument from init/update.
    // Effect UI builds both component shapes with these same functions and schemas.
    const init = Tour.init as Owner["init"];
    // SAFETY: The host passes collected reports in slot six, with messages from Tour.message.
    const update = Tour.update as Owner["update"];
    let session = initialTourSession();
    let next = init({ session });
    const reported: Array<TourEvent> = [];
    for (const message of first === "ReadRecords" ? [read, evaluate] : [evaluate, read]) {
      next = update(next.model, message, { session }, undefined, undefined, collected);
      for (const event of next.events) {
        if (event._tag === "Changed") session = event.session;
        if (event._tag === "Reported") reported.push(event.event);
      }
    }
    expect(reported).toEqual([]);
    expect(session.records.setup?.status).toBe("completed");
  }
);
