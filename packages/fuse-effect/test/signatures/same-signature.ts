// The type cases in this folder, one file per component, mirror the kit's signatures, so a call the
// kit accepts compiles against the wrapper too. `type-check` compiles them. Oracle: the kit's own
// signatures.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

/** `true` when `A` and `B` are the same type. */
export type Exactly<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** The parts a kit component hands its view. */
export type KitParts<C> = Component.Headless.Parts<C>;

/** `true` when `A` is `never`, which a part record or a part becomes when its inference fails. */
type IsNever<A> = [A] extends [never] ? true : false;

/**
 * What `Incompatible` and `Missing` hold for a record that is `never`, so a row whose Fuse or kit
 * record failed to infer fails instead of comparing no parts.
 */
export type NeverRecord = "a part record is never";

/** `true` when the wrapper's part `Name` has the kit part's signature. */
export type Same<P, K, Name extends keyof P & keyof K> = Exactly<P[Name], K[Name]>;

/** A message no part sends, so a builder that keeps it kept the consumer's messages. */
type ProbeMsg = { readonly "~probe": "message" };

/** Requirements no part has, so a builder that keeps them kept the consumer's requirements. */
type ProbeR = { readonly "~probe": "requirements" };

/** A second message and requirements, which a part that keeps the first does not return. */
type OtherMsg = { readonly "~probe": "other message" };
type OtherR = { readonly "~probe": "other requirements" };

/**
 * A consumer's builder of `Tag`, with the message `M` and the requirements `R`: the class `h` gives
 * that tag, `Html.VoidElement` for a void tag and `Html.Element` for the rest.
 */
type ProbeBuilder<Tag extends string, M, R> = Tag extends Html.VoidTag
  ? Html.VoidElement<M, R, Html.EventsOf<Tag>, HTMLElementTagNameMap[Tag], Tag>
  : Tag extends keyof HTMLElementTagNameMap
    ? Html.Element<M, R, Html.EventsOf<Tag>, HTMLElementTagNameMap[Tag], Tag>
    : View.ElementBuilder<M, R, Html.Events, unknown, Tag>;

/** The tag a builder target takes, or `never` for anything else. */
type TargetTag<T> = T extends View.PartTarget<infer Tag> ? Tag : never;

/**
 * Where a kit part takes its builder: `"builder"` for a part that takes the builder first, as
 * `trigger(h.button)`, `"options"` for one that takes it as `element`, as `item({ element, value })`,
 * and `"none"` for a part that takes no builder, such as `open`.
 */
type BuilderPlace<KitPart> = KitPart extends (first: infer First, ...rest: infer _Rest) => infer _Result
  ? [TargetTag<First>] extends [never]
    ? First extends { readonly element: infer Element }
      ? [TargetTag<Element>] extends [never]
        ? "none"
        : "options"
      : "none"
    : "builder"
  : "none";

/**
 * The signature of the kit part's call with a probe builder of message `M` and requirements `R`,
 * returning a builder of the same tag with message `RM` and requirements `RR`, or `undefined`.
 */
type ProbeSignature<KitPart, M, R, RM, RR> = KitPart extends (
  first: infer First,
  ...rest: infer Rest
) => infer _Result
  ? BuilderPlace<KitPart> extends "builder"
    ? (
        first: ProbeBuilder<TargetTag<First>, M, R>,
        ...rest: Rest
      ) => ProbeBuilder<TargetTag<First>, RM, RR> | undefined
    : First extends { readonly element: infer Element }
      ? (
          first: Omit<First, "element"> & { readonly element: ProbeBuilder<TargetTag<Element>, M, R> },
          ...rest: Rest
        ) => ProbeBuilder<TargetTag<Element>, RM, RR> | undefined
      : never
  : never;

/** `true` when `Part` is assignable to the signature `Signature`. */
type Fits<Part, Signature> = [Part] extends [Signature] ? true : false;

/**
 * `true` when the Fuse part, called as the kit part is called with a concrete builder, returns that
 * builder's own type: its tag, message and requirements. TypeScript instantiates a generic part with
 * the builder when it relates the part to the concrete call. A part that returns the builder fits
 * that call returning the builder, and not the same call returning a builder of another message and
 * requirements, which a part that returns `any`, or a builder with no message, also fits. A part
 * that takes no builder passes, and so does one whose kit part keeps no concrete builder, such as
 * Switch's `root`, whose message is the view's.
 */
type ProbedLikeTheKit<FusePart, KitPart> =
  BuilderPlace<KitPart> extends "none"
    ? true
    : Fits<KitPart, ProbeSignature<KitPart, ProbeMsg, ProbeR, ProbeMsg, ProbeR>> extends false
      ? true
      : Fits<FusePart, ProbeSignature<KitPart, ProbeMsg, ProbeR, ProbeMsg, ProbeR>> extends false
        ? false
        : Fits<FusePart, ProbeSignature<KitPart, ProbeMsg, ProbeR, OtherMsg, OtherR>> extends true
          ? false
          : true;

/** `true` when the Fuse part has the kit part's `"~R"` key, as `View.wrapPart` gives it, or the kit part has none. */
type KeepsRequirementsKey<FusePart, KitPart> = "~R" extends keyof KitPart
  ? "~R" extends keyof FusePart
    ? true
    : false
  : true;

/**
 * `true` when the Fuse part can stand in for the kit part: called with a concrete builder as the kit
 * part is, it returns that builder's own type, not `any`; every call the kit part takes, the Fuse
 * part takes; and it carries the kit part's `"~R"` key with the same requirements, as `View.wrapPart`
 * gives it. A part that is `never` stands in for nothing.
 */
export type Compatible<FusePart, KitPart> =
  IsNever<FusePart> extends true
    ? false
    : IsNever<KitPart> extends true
      ? false
      : ProbedLikeTheKit<FusePart, KitPart> extends true
        ? [FusePart] extends [KitPart]
          ? KeepsRequirementsKey<FusePart, KitPart> extends true
            ? Exactly<View.PartRequirements<FusePart>, View.PartRequirements<KitPart>>
            : false
          : false
        : false;

/** The names of the parts both records have whose Fuse part cannot stand in for the kit's. */
export type Incompatible<P, K> =
  IsNever<P> extends true
    ? NeverRecord
    : IsNever<K> extends true
      ? NeverRecord
      : {
          [Name in keyof P & keyof K]-?: Compatible<P[Name], K[Name]> extends true ? never : Name;
        }[keyof P & keyof K];

/** The names of the kit's parts the Fuse record leaves out. */
export type Missing<P, K> =
  IsNever<P> extends true ? NeverRecord : IsNever<K> extends true ? NeverRecord : Exclude<keyof K, keyof P>;

/**
 * The kit parts a Fuse record hands its view beside its own, for a component that draws only some
 * of a kit component's parts. `Missing` against it fails when the record drops one of them, and
 * `Incompatible` checks each, so a dropped part cannot shrink the comparison to nothing.
 */
export type SharedKitParts<K, Names extends keyof K> = Pick<K, Names>;
