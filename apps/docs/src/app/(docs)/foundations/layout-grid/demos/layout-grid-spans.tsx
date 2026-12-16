"use client";

import { Text } from "@elmeragroup/fuse/text";

/** Rows of spans on 12 columns. Each row's spans add up to 12. */
const ROWS = [[12], [8, 4], [6, 6], [4, 4, 4], [3, 3, 3, 3], [3, 6, 3]] as const;

export function LayoutGridSpans() {
  return (
    <div className="flex w-full flex-col gap-2">
      <div aria-hidden className="grid grid-cols-12 gap-2">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="text-xs rounded-sm bg-info/15 py-1 text-center text-foreground">
            {index + 1}
          </div>
        ))}
      </div>
      {ROWS.map((row) => (
        <div key={row.join("-")} className="grid grid-cols-12 gap-2">
          {row.map((span, index) => (
            <div
              key={index}
              className="col-span-(--span) rounded-md border bg-card py-3 text-center"
              style={{ "--span": String(span) }}>
              <Text size="sm">Span {span}</Text>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
