import { describe, expect, it } from "vitest";

import { withAddedToastPriority, withUpdatedToastPriority } from "./toast-priority";
import type { ToastPriority } from "./toast-priority";

/** A toast's options as a renderer passes them: its text beside the fields the rule reads. */
type ToastOptions = {
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly type?: string | undefined;
  readonly priority?: ToastPriority | undefined;
};

// Expectations come from React Fuse's toast documentation and the priority table in its
// toast.browser.test.tsx: an `error` toast is `high` and every other status, or none, `low`, unless
// the toast sets `priority`. An update that sets `priority` keeps it, one that names `type` without
// `priority` takes the new status's, even for `type: undefined`, and one that names neither has no
// `priority` key, so the toast keeps its own, `priority: undefined` included.

describe("withAddedToastPriority", () => {
  it.each<readonly [ToastOptions, ToastPriority]>([
    [{ type: "error", title: "Outage" }, "high"],
    [{ type: "info", title: "Info note" }, "low"],
    [{ type: "success", title: "Done note" }, "low"],
    [{ type: "warning", title: "Careful note" }, "low"],
    [{ type: "loading", title: "Busy note" }, "low"],
    [{ title: "Plain" }, "low"],
    [{ type: "error", priority: "low", title: "Quiet error" }, "low"],
    [{ type: "success", priority: "high", title: "Loud success" }, "high"],
  ])("adds %o with %s priority", (toast, priority) => {
    expect(withAddedToastPriority(toast)).toStrictEqual({ ...toast, priority });
  });

  it("derives the priority when the toast's own is undefined", () => {
    expect(withAddedToastPriority({ type: "error", priority: undefined })).toStrictEqual({
      type: "error",
      priority: "high",
    });
  });
});

describe("withUpdatedToastPriority", () => {
  it.each<readonly [ToastOptions, ToastOptions]>([
    [{ description: "Retry now" }, { description: "Retry now" }],
    [{ type: "error" }, { type: "error", priority: "high" }],
    [{ type: "warning" }, { type: "warning", priority: "low" }],
    [
      { type: undefined, description: undefined },
      { type: undefined, description: undefined, priority: "low" },
    ],
    [
      { type: "error", priority: "low" },
      { type: "error", priority: "low" },
    ],
    [{ priority: "high" }, { priority: "high" }],
    [{ priority: undefined, title: "Kept" }, { title: "Kept" }],
  ])("changes %o as %o", (changes, expected) => {
    expect(withUpdatedToastPriority(changes)).toStrictEqual(expected);
  });
});
