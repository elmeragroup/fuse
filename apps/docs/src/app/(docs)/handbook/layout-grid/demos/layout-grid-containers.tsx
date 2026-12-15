"use client";

import { Text } from "@elmeragroup/fuse/text";

const WIDEST = 1032;
const GUTTER = 24;

const CONTAINERS = [
  { width: 680, columns: 8, use: "Self-service pages and forms" },
  { width: 856, columns: 10, use: "Wide tables, two cards side by side" },
  { width: 1032, columns: 12, use: "Dashboards and brand pages" },
] as const;

/**
 * The three container widths drawn to one scale, each centered as a page centers it, with its 64px
 * columns and 24px gutters.
 */
export function LayoutGridContainers() {
  return (
    <div className="flex w-full flex-col gap-5">
      {CONTAINERS.map(({ width, columns, use }) => (
        <div key={width} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <Text weight="medium">{width}px</Text>
            <Text size="sm" variant="muted">
              {columns} columns of 64px · {use}
            </Text>
          </div>
          <div className="w-full rounded-md bg-muted py-2">
            <div
              aria-hidden
              className="mx-auto grid h-10 w-(--bar-width) grid-cols-(--bar-columns) gap-x-(--bar-gutter)"
              style={{
                "--bar-width": `${String((width / WIDEST) * 100)}%`,
                "--bar-columns": `repeat(${String(columns)}, minmax(0, 1fr))`,
                "--bar-gutter": `${String((GUTTER / width) * 100)}%`,
              }}>
              {Array.from({ length: columns }, (_, index) => (
                <div key={index} className="rounded-sm bg-info/25" />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
