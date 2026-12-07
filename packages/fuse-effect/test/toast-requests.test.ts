import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { Toaster } from "effect/ui/kit";
import { describe, expect, it } from "vitest";

import { requestToast, requestToastUpdate, withToast } from "../src/toast";

// Core's toast-priority tests hold React Fuse's priority table. These hold the request shapes the
// kit's `ToastProvider` takes, with that priority applied: an `error` toast added as `high`, and an
// update naming `type` taking that status's priority.

describe("requestToast", () => {
  it("builds a RequestedAdd with the sender's id and the status's priority", () => {
    expect(requestToast({ id: "outage", type: "error", title: "Outage" })).toStrictEqual({
      _tag: "RequestedAdd",
      toast: { id: "outage", type: "error", title: "Outage", priority: "high" },
    });
  });
});

describe("requestToastUpdate", () => {
  it("builds a RequestedUpdate for the id, with the priority of the type it names", () => {
    expect(requestToastUpdate("save", { type: "warning", description: "Retry" })).toStrictEqual({
      _tag: "RequestedUpdate",
      id: "save",
      type: "warning",
      description: "Retry",
      priority: "low",
    });
  });
});

describe("withToast", () => {
  it("closes the loading toast when a typed failure also has a defect", async () => {
    const mixed = Effect.failCause(Cause.combine(Cause.fail("write rejected"), Cause.die("cleanup broke")));
    const requests = await Effect.runPromise(
      Effect.gen(function* () {
        const toaster = yield* Toaster;
        yield* Effect.exit(
          withToast(mixed, { loading: "Writing…", success: "Saved", error: "Write failed" })
        );
        return yield* toaster.requests.pipe(Stream.take(2), Stream.runCollect);
      }).pipe(Effect.provide(Toaster.layer))
    );
    expect(requests.map(({ _tag }) => _tag)).toEqual(["RequestedAdd", "RequestedClose"]);
  });
});
