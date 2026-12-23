// Late hydration of a live line chart's parts, in Chromium and WebKit. A part whose code loads after
// the rest of the page hydrates once the feed has moved on. It must hydrate against the readings the
// server wrote, with no recoverable error, and then show the newer ones.
import { Suspense, use, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import "../../../dist/styles.css";
import { fkasPrivate } from "../../../test/themed-browser-render";
import { LocaleProvider } from "../../intl/locale-context";
import { ThemeScope } from "../../theme/theme-scope";
import "./chart.css";
import { LiveLineChart } from "./live-line-chart-namespace";
import type { LiveLineChartPoint } from "./live-line-chart-root";

type Append = (point: LiveLineChartPoint) => void;

/**
 * The feed's owner, a client component. The chart's parts reach it as children, as from a server
 * page, so a new reading renders no part again.
 */
function Feed({
  now,
  onHydrated,
  children,
}: {
  readonly now: number;
  readonly onHydrated: ((append: Append) => void) | undefined;
  readonly children: ReactNode;
}) {
  const [data, setData] = useState<readonly LiveLineChartPoint[]>([
    { time: now - 2000, value: 10 },
    { time: now - 1000, value: 20 },
  ]);
  useEffect(() => {
    onHydrated?.((point) => setData((points) => [...points, point]));
  }, [onHydrated]);
  return (
    <LiveLineChart.Root data={data} aria-label="Spotpris">
      {children}
    </LiveLineChart.Root>
  );
}

/** A part that waits on `ready` in the browser, and renders at once on the server. */
function Late({ ready, children }: { readonly ready: Promise<void> | null; readonly children: ReactNode }) {
  if (ready !== null) use(ready);
  return children;
}

function Fixture({
  now,
  part,
  ready,
  onHydrated,
}: {
  readonly now: number;
  readonly part: ReactNode;
  readonly ready: Promise<void> | null;
  readonly onHydrated?: (append: Append) => void;
}) {
  return (
    <ThemeScope theme={fkasPrivate}>
      <LocaleProvider locale="nb-NO" timeZone="Europe/Oslo">
        <div style={{ width: 400 }}>
          <Feed now={now} onHydrated={onHydrated}>
            <Suspense fallback={null}>
              <Late ready={ready}>{part}</Late>
            </Suspense>
          </Feed>
        </div>
      </LocaleProvider>
    </ThemeScope>
  );
}

describe("a part that hydrates after the feed moved on", () => {
  // The axis over 10 to 900 has a tick at 800 and none at 900.
  it.each([
    { name: "Badge", part: <LiveLineChart.Badge />, slot: "live-line-chart-badge", shows: "900" },
    { name: "YAxis", part: <LiveLineChart.YAxis />, slot: "chart-y-axis", shows: "800" },
  ])("hydrates $name as the server wrote it, then shows the new reading", async ({ part, slot, shows }) => {
    const now = Date.now();
    const host = document.createElement("div");
    host.innerHTML = renderToString(<Fixture now={now} part={part} ready={null} />);
    document.body.append(host);
    const errors: string[] = [];
    const ready = Promise.withResolvers<void>();
    const hydrated = Promise.withResolvers<Append>();
    const root = hydrateRoot(
      host,
      <Fixture now={now} part={part} ready={ready.promise} onHydrated={hydrated.resolve} />,
      { onRecoverableError: (error) => errors.push(String(error)) }
    );
    onTestFinished(() => {
      root.unmount();
      host.remove();
    });
    // The badge and the axis are aria-hidden plot output, and only their slot names them.
    const text = () => host.querySelector(`[data-slot="${slot}"]`)?.textContent;
    const append = await hydrated.promise;
    append({ time: now, value: 900 });
    // The option takes its description from Root, which has shown the new reading by now.
    await expect.element(page.getByRole("option")).toHaveAccessibleDescription(/900/);
    expect(text()).not.toContain(shows);
    ready.resolve();
    await expect.poll(text).toContain(shows);
    expect(errors).toEqual([]);
  });
});
