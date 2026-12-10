"use client";

import { useState } from "react";
import type { ReactElement } from "react";

import {
  liveSizerScope,
  liveSizerTexts,
  liveWidest,
} from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import type { LiveWidest } from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { ValueFormat } from "./chart-types";

/**
 * The widest label shown so far under one locale and format, which `liveWidest` keeps across
 * renders.
 */
function useWidest(texts: readonly string[], locale: SupportedLocale, format: ValueFormat): string | null {
  const scope = liveSizerScope(locale, format);
  const [held, setHeld] = useState<LiveWidest>(() => liveWidest(null, texts, scope));
  const next = liveWidest(held, texts, scope);
  if (next !== held) setHeld(next);
  return next.text;
}

/**
 * A hidden sizer that gives a column beside the plot the width of the labels it prints: the ones
 * it shows now and the widest it has shown under the same locale and format, so a value that prints
 * narrower than the last one leaves the column, and the plot beside it, where they were.
 *
 * @param props - The labels shown now, what they print in, and `"pill"` to size them as the
 *   badge's pill.
 * @returns The sizer.
 */
export function WidestSizer({
  texts,
  locale,
  format,
  part,
}: {
  readonly texts: readonly string[];
  readonly locale: SupportedLocale;
  readonly format: ValueFormat;
  readonly part?: "pill";
}): ReactElement {
  const widest = useWidest(texts, locale, format);
  return (
    <span data-slot="chart-axis-sizer">
      {liveSizerTexts(texts, widest).map((text) => (
        <span key={text} data-part={part}>
          {text}
        </span>
      ))}
    </span>
  );
}
