// The type cases in this folder, one file per component, mirror the kit's signatures, so a call the
// kit accepts compiles against the wrapper too. `type-check` compiles them. Oracle: the kit's own
// signatures.
import type * as Component from "effect/ui/Component";

/** `true` when `A` and `B` are the same type. */
export type Exactly<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** The parts a kit component hands its view. */
export type KitParts<C> = Component.Headless.Parts<C>;

/** `true` when the wrapper's part `Name` has the kit part's signature. */
export type Same<P, K, Name extends keyof P & keyof K> = Exactly<P[Name], K[Name]>;
