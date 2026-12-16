"use client";

import type { ReactNode } from "react";

import { Heading } from "@elmeragroup/fuse/heading";
import { Text } from "@elmeragroup/fuse/text";

const LEVELS = [1, 2, 3, 4, 5, 6] as const;

/** One step of the scale: its name beside a live sample. The table above gives its values. */
function Step({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="sm:grid-cols-[9rem_1fr] sm:items-baseline grid gap-x-6 gap-y-1 border-t py-3">
      <Text size="sm" variant="muted">
        {name}
      </Text>
      {children}
    </div>
  );
}

export function TypeScale() {
  return (
    <div className="max-w-2xl w-full">
      {LEVELS.map((level) => (
        <Step key={level} name={`Heading ${String(level)}`}>
          <Heading level={level} noMargin>
            Your electricity this month
          </Heading>
        </Step>
      ))}
      <Step name="Body large">
        <Text size="lg">Your December bill is ready.</Text>
      </Step>
      <Step name="Body">
        <Text>The price follows the spot price each hour, plus a fixed monthly fee.</Text>
      </Step>
      <Step name="Body small">
        <Text size="sm">Updated 15 December at 16:00.</Text>
      </Step>
    </div>
  );
}
