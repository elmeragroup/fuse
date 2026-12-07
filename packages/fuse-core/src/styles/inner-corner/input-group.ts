import { cn } from "../cn";
import { publishShellBoundary } from "../corner-radius";

// The inner-corner shells of InputGroup addons. The rules every shell follows are in
// `corner-radius.ts`. Each constant pairs a part's rung or padding with the corner it publishes.

/**
 * An inline-start InputGroup addon. It pads with the md control icon inset,
 * `--control-px-icon-md`, less 4px beside a button and 0.15rem beside a kbd, and publishes the
 * field corner less that padding and the border. A button sets the padding when the addon also
 * holds a kbd. The addon trims its own padding instead of taking a negative margin, so it stays
 * inside the group's border and a full-width group never scrolls its page sideways.
 */
export const addonStartShellClass = cn(
  "pl-(--control-px-icon-md) [--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md))] has-[>button]:pl-[calc(var(--control-px-icon-md)-var(--spacing))] has-[>button]:[--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md)+var(--spacing))] has-[>kbd]:not-has-[>button]:pl-[calc(var(--control-px-icon-md)-0.15rem)] has-[>kbd]:not-has-[>button]:[--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md)+0.15rem)] [&>kbd]:rounded-inner",
  publishShellBoundary
);

/**
 * The inline-end mirror of {@link addonStartShellClass}.
 */
export const addonEndShellClass = cn(
  "pr-(--control-px-icon-md) [--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md))] has-[>button]:pr-[calc(var(--control-px-icon-md)-var(--spacing))] has-[>button]:[--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md)+var(--spacing))] has-[>kbd]:not-has-[>button]:pr-[calc(var(--control-px-icon-md)-0.15rem)] has-[>kbd]:not-has-[>button]:[--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-icon-md)+0.15rem)] [&>kbd]:rounded-inner",
  publishShellBoundary
);

/**
 * A block-start or block-end InputGroup addon: the md control inset, `--control-px-md`, inline.
 */
export const addonBlockShellClass = cn(
  "px-(--control-px-md) [--shell-inner:max(0px,var(--field-corner)-1px-var(--control-px-md))] [&>kbd]:rounded-inner",
  publishShellBoundary
);
