// A tour's server HTML and its hydration, in Chromium and WebKit. Unit under test: the `Tour`'s
// state and its popup from server HTML to the hydrated page. Oracles: React Fuse's
// `tour-hydration.engines.browser.test.tsx`, whose rule is that the server and hydration answer a
// tour's status from `initialRecords`, every other tour "unknown", with no popup, and the hydration
// contract of `serveAndHydrate`, which adopts every server node and builds none afresh.
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import "../dist/themes.css";
import { memoryTourStorage } from "../src/tour";
import { hydrateTour } from "./tour-fixtures";

describe("Tour on the server", () => {
  const finishedElsewhere = memoryTourStorage({ welcome: { status: "completed", v: 1, at: 2 } });

  it("renders a finished tour's status from initialRecords on the server, hydrates without a rebuild, then shows storage's newer one", async () => {
    const initialRecords = { welcome: { status: "dismissed" as const, v: 1, at: 1 } };
    const { html, rebuilt } = await hydrateTour({ initialRecords }, finishedElsewhere);
    expect(html).toContain(">dismissed<");
    expect(html).not.toContain('role="dialog"');
    expect(rebuilt()).toEqual([]);
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("completed");
    expect(page.getByRole("dialog").query()).toBeNull();
  });

  it("renders unknown on the server without initialRecords, hydrates without a rebuild, then shows the stored status", async () => {
    const { html, rebuilt } = await hydrateTour({}, finishedElsewhere);
    expect(html).toContain(">unknown<");
    expect(rebuilt()).toEqual([]);
    await expect.element(page.getByRole("status", { name: "welcome state" })).toHaveTextContent("completed");
  });
});
