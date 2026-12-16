/* oxlint-disable fuse/one-browser-test-per-module -- a host without themes.css: the heading roles fall back when no theme declares them, and heading.browser.test.tsx loads themes.css for its whole page */
import type { CSSProperties } from "react";

import { describe, expect, it } from "vitest";

// No themes.css: only themes.css declares the heading roles, so these headings see a host that
// declares none of them, or only the ones it sets itself.
import "../../../dist/styles.css";
import { render } from "../../../test/browser-render";
import { headingNamed, layoutPx, px, stampDensity } from "../../../test/themed-browser-render";
import { Heading } from "./heading";

const LEVELS = [1, 2, 3, 4, 5, 6] as const;

function LevelHeadings({ prefix, style }: { prefix: string; style?: CSSProperties }) {
  return (
    <div style={style}>
      {LEVELS.map((level) => (
        <Heading key={level} level={level}>{`${prefix} ${String(level)}`}</Heading>
      ))}
    </div>
  );
}

/** The computed size, line height and weight of a prefix's h1 to h6. */
function types(prefix: string): readonly { size: number; leading: number; weight: string }[] {
  return LEVELS.map((level) => {
    const style = getComputedStyle(headingNamed(`${prefix} ${String(level)}`, level));
    return { size: px(style.fontSize), leading: layoutPx(style.lineHeight), weight: style.fontWeight };
  });
}

describe("Heading level scale without themes.css", () => {
  it("keeps the shared scale when the host sets no heading role", () => {
    render(<LevelHeadings prefix="Host" />);
    expect(types("Host")).toEqual([
      { size: 24, leading: 32, weight: "500" },
      { size: 20, leading: 28, weight: "500" },
      { size: 18, leading: 24, weight: "500" },
      { size: 16, leading: 24, weight: "500" },
      { size: 14, leading: 20, weight: "500" },
      { size: 14, leading: 20, weight: "500" },
    ]);
    stampDensity("comfortable");
    // The agreed type scale, on the 4px line-height grid, at the neutral 500.
    expect(types("Host")).toEqual([
      { size: 32, leading: 40, weight: "500" },
      { size: 28, leading: 36, weight: "500" },
      { size: 24, leading: 32, weight: "500" },
      { size: 20, leading: 28, weight: "500" },
      { size: 18, leading: 24, weight: "500" },
      { size: 16, leading: 24, weight: "500" },
    ]);
  });

  it("sets the scale from the host's own heading roles", () => {
    // A host can supply either scale without loading themes.css.
    render(
      <LevelHeadings
        prefix="Dense"
        style={{
          "--dense-heading-1-size": "1.25rem",
          "--dense-heading-1-leading": "1.75rem",
          "--dense-heading-2-weight": "600",
        }}
      />
    );
    expect(types("Dense").slice(0, 2)).toEqual([
      { size: 20, leading: 28, weight: "500" },
      { size: 20, leading: 28, weight: "600" },
    ]);
    stampDensity("comfortable");
    // A host that keeps its own tokens sets a smaller h1 and the bold weight on h2 and h6 only.
    render(
      <LevelHeadings
        prefix="Mapped"
        style={{
          "--heading-1-size": "1.5rem",
          "--heading-1-leading": "2rem",
          "--heading-2-weight": "700",
          "--heading-6-weight": "700",
        }}
      />
    );
    expect(types("Mapped")).toEqual([
      { size: 24, leading: 32, weight: "500" },
      { size: 28, leading: 36, weight: "700" },
      { size: 24, leading: 32, weight: "500" },
      { size: 20, leading: 28, weight: "500" },
      { size: 18, leading: 24, weight: "500" },
      { size: 16, leading: 24, weight: "700" },
    ]);
  });
});
