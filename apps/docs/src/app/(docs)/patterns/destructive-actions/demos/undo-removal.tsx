"use client";

import { useRef, useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Toast } from "@elmeragroup/fuse/toast";

const READINGS = [
  { id: "2026-10-01", label: "1 October", value: "48 210 kWh" },
  { id: "2026-09-01", label: "1 September", value: "47 890 kWh" },
  { id: "2026-08-01", label: "1 August", value: "47 615 kWh" },
];

function Readings() {
  const toastManager = Toast.useToastManager();
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const list = useRef<HTMLUListElement>(null);

  function restore(id: string) {
    setRemoved((current) => new Set([...current].filter((removedId) => removedId !== id)));
  }

  function remove(reading: (typeof READINGS)[number]) {
    // The button goes with its row, so focus moves to the list first.
    list.current?.focus();
    setRemoved((current) => new Set(current).add(reading.id));
    const toastId = toastManager.add({
      title: "Reading removed",
      description: `The reading of ${reading.label}.`,
      // Longer than the 5 second default, so keyboard users can reach Undo.
      timeout: 10_000,
      actionProps: {
        children: "Undo",
        onClick: () => {
          restore(reading.id);
          toastManager.close(toastId);
          list.current?.focus();
        },
      },
    });
  }

  return (
    <ul
      ref={list}
      tabIndex={-1}
      aria-label="Meter readings"
      className="text-sm flex flex-col gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring">
      {READINGS.filter((reading) => !removed.has(reading.id)).map((reading) => (
        <li
          key={reading.id}
          className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
          <span>
            {reading.label} · {reading.value}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Remove reading of ${reading.label}`}
            onClick={() => remove(reading)}>
            Remove
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function UndoRemoval() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    // `container` and `absolute` keep the stack inside this preview. An app renders one
    // viewport, fixed to the window.
    <div ref={viewportRef} className="max-w-sm relative min-h-[22rem] w-full">
      <Toast.Provider>
        <Readings />
        <Toast.Viewport
          container={viewportRef}
          className="sm:right-0 sm:bottom-0 sm:w-full absolute right-0 bottom-0 w-full"
        />
      </Toast.Provider>
    </div>
  );
}
