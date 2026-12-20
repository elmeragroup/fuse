import { afterEach } from "vitest";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { stopAll } from "./mount-core.ts";

export { mountEffect } from "./mount-core.ts";

// A modal left open would keep the page inert and scroll-locked for the next test.
afterEach(async ({ task }) => {
  await saveFailure(task);
  await stopAll();
});
