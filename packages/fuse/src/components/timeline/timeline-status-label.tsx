"use client";

import type { ReactElement } from "react";

import { timelineStrings } from "@elmeragroup/fuse-core/components/timeline/intl/index";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";

/** The statuses the dictionary names. `current` has no default text: `aria-current` announces it. */
export type TimelineLabeledStatus = "complete" | "upcoming" | "error";

/**
 * The dictionary's text for an Item's status, visually hidden and followed by a space so it does
 * not run into the Item's inline children. It is package-private. Only the client knows the locale,
 * through LocaleProvider, so this child is the only client module in Timeline, and the Item
 * stays a server component.
 */
export function TimelineStatusLabel({ status }: { readonly status: TimelineLabeledStatus }): ReactElement {
  const strings = useLocalizedStrings(timelineStrings);
  return <span className="sr-only">{`${strings.format(status)} `}</span>;
}
