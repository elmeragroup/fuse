"use client";

import { Card } from "@elmeragroup/fuse/card";
import { Text } from "@elmeragroup/fuse/text";

/** Columns 5 to 8 show from 8 columns, and 9 to 12 from 12. */
function columnClass(index: number): string {
  if (index >= 8) return "hidden @4xl:block";
  if (index >= 4) return "hidden @2xl:block";
  return "block";
}

const CARDS = [
  { title: "Usage this month", span: "col-span-4 @2xl:col-span-8" },
  { title: "Price now", span: "col-span-4" },
  { title: "Next invoice", span: "col-span-4" },
  { title: "Agreement", span: "col-span-4" },
  { title: "Meter point", span: "col-span-4" },
] as const;

export function LayoutGrid() {
  return (
    // The grid queries this box, the content area, never the window. Under 672px (`@2xl`) it has
    // 4 columns and 16px gutters, then 8 columns and 24px gutters, and 12 from 896px (`@4xl`). The
    // page margin grows with it: 16, 24 and 32px.
    <div className="@container w-full">
      <div className="@2xl:px-6 @4xl:px-8 px-4 py-2">
        <Text size="sm" variant="muted">
          <span className="@2xl:hidden">4 columns, 16px gutters</span>
          <span className="@2xl:inline @4xl:hidden hidden">8 columns, 24px gutters</span>
          <span className="@4xl:inline hidden">12 columns, 24px gutters</span>
        </Text>
        <div className="mt-3 flex flex-col gap-4">
          <div aria-hidden className="@2xl:grid-cols-8 @2xl:gap-6 @4xl:grid-cols-12 grid grid-cols-4 gap-4">
            {Array.from({ length: 12 }, (_, index) => (
              <div
                key={index}
                className={`text-xs rounded-sm bg-info/15 py-1 text-center text-foreground ${columnClass(index)}`}>
                {index + 1}
              </div>
            ))}
          </div>
          <div className="@2xl:grid-cols-8 @2xl:gap-6 @4xl:grid-cols-12 grid grid-cols-4 gap-4">
            {CARDS.map(({ title, span }) => (
              <Card.Root key={title} className={span}>
                <Card.Content>
                  <Text weight="medium">{title}</Text>
                </Card.Content>
              </Card.Root>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
