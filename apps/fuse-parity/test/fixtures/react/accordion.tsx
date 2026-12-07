import { useState } from "react";
import type { ReactElement } from "react";

import { Accordion } from "@elmeragroup/fuse/accordion";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { FAQ } from "../effect/accordion";
import { renderIn } from "../render-in";

// React Fuse drawing the accordion of `../effect/accordion.ts`.

function AccordionOracle({ value }: { readonly value: ReadonlyArray<string> }): ReactElement {
  const [open, setOpen] = useState<string[]>([...value]);
  return (
    <Accordion.Root value={open} onValueChange={(next) => setOpen(next.map(String))}>
      {FAQ.map((entry) => (
        <Accordion.Item key={entry.id} value={entry.id}>
          <Accordion.Header>
            <Accordion.Trigger>{entry.question}</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>{entry.answer}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

/**
 * Renders React Fuse's Accordion over `FAQ`, as `mountAccordion` draws the adapter's.
 *
 * @param value - The open items at the start.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAccordionOracle = (value: ReadonlyArray<string>, theme: ThemeInput = fkasPrivate) =>
  renderIn(<AccordionOracle value={value} />, theme);
