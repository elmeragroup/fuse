// A setup file of Fuse's and Fuse Effect's browser projects: it turns failure capture on
// (`failure-capture.ts`), keeps the file's Playwright trace while its tests run, and saves a failed
// test's page after the test file's own `afterEach` hooks.
import { afterAll, afterEach, beforeAll } from "vitest";
import { commands } from "vitest/browser";

import { enableFailureCapture, saveFailure } from "./failure-capture";

enableFailureCapture();
beforeAll(() => commands.startFailureTrace());
afterEach(({ task }) => saveFailure(task));
afterAll(() => commands.stopFailureTrace());
