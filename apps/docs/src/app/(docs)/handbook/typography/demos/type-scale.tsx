"use client";

import type { ReactNode } from "react";

import { Heading } from "@elmeragroup/fuse/heading";
import { Text } from "@elmeragroup/fuse/text";

const HEADINGS = [
  { level: 1, values: "32/40" },
  { level: 2, values: "28/36" },
  { level: 3, values: "24/32" },
  { level: 4, values: "20/28" },
  { level: 5, values: "18/24" },
  { level: 6, values: "16/24" },
] as const;

/** One step of the scale: its name and values beside a live sample. */
function Step({ name, values, children }: { name: string; values: string; children: ReactNode }) {
  return (
    <div className="sm:grid-cols-[9rem_1fr] sm:items-baseline grid gap-x-6 gap-y-1 border-t py-3">
      <Text size="sm" variant="muted">
        {name} · {values}
      </Text>
      {children}
    </div>
  );
}

export function TypeScale() {
  return (
    <div className="max-w-2xl w-full">
      {HEADINGS.map(({ level, values }) => (
        <Step key={level} name={`Heading ${String(level)}`} values={values}>
          <Heading level={level} noMargin>
            Your electricity this month
          </Heading>
        </Step>
      ))}
      <Step name="Body" values="14/20 dense, 16/24 comfortable">
        <Text>The price follows the spot price each hour, plus a fixed monthly fee.</Text>
      </Step>
      <Step name="Body small" values="12/16 dense, 14/20 comfortable">
        <Text size="sm">Updated 15 December at 16:00.</Text>
      </Step>
    </div>
  );
}
