// React decides which ghost to keep from the filters it rendered. Restoring the chip's place
// is a separate step because the table updater reads the latest filters, which may have changed.

import type { FilterField } from "./filter-fields";
import { moveEntry } from "./filter-model";
import type { DataTableFilterEntry, DataTableFilterState, FilterValue } from "./filter-model";

type Ghost = { readonly value: FilterValue; readonly index: number };

/**
 * The chip that keeps the open popover anchored until the user refills it or closes the popover.
 * Returns the same ghost object when the write leaves it unchanged.
 */
export function ghostAfterWrite(
  before: DataTableFilterState,
  after: DataTableFilterState,
  id: string,
  ghost: Ghost | null
): Ghost | null {
  const index = before.findIndex((entry) => entry.id === id);
  const entry = before[index];
  const filled = after.some((item) => item.id === id);
  if (entry !== undefined && !filled) return { value: entry.value, index };
  return entry === undefined && filled ? null : ghost;
}

/**
 * Restores a refilled chip to its place. A filter already present in the latest table state
 * keeps its current position, even if the editor still shows a ghost.
 */
export function refillGhost(
  before: readonly { readonly id: string }[],
  after: DataTableFilterState,
  id: string,
  ghost: Ghost | null
): DataTableFilterState {
  return ghost === null || before.some((entry) => entry.id === id)
    ? after
    : moveEntry(after, id, ghost.index);
}

/** The applied chips in order, with the open editor's ghost at its old index or at the end. */
export function filterChips<Field extends FilterField<unknown>>(
  filters: DataTableFilterState,
  fieldOf: (id: string) => Field | undefined,
  ghost: (Ghost & { readonly id: string }) | null
): ReadonlyArray<DataTableFilterEntry & { readonly field: Field; readonly ghost: boolean }> {
  const chips = filters.flatMap(({ id, value }) => {
    const field = fieldOf(id);
    return field === undefined ? [] : [{ id, value, field, ghost: false }];
  });
  if (ghost !== null && !chips.some((chip) => chip.id === ghost.id)) {
    const field = fieldOf(ghost.id);
    if (field !== undefined) {
      chips.splice(ghost.index, 0, { id: ghost.id, value: ghost.value, field, ghost: true });
    }
  }
  return chips;
}
