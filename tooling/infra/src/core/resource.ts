/**
 * What a resource is, and what a provider must do to converge one.
 *
 * Desired state is the code and its inputs. Actual state lives in the cloud and is read on every
 * run, so there is no state file to drift from it. A provider reads the resource, compares the
 * desired props with what it read, and reconciles. A reconcile converges from whatever exists, so
 * the next run repairs a run that was cut off mid-write.
 */

import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** A deployment stage, such as `test` or `prod`: a lowercase letter, then up to 15 lowercase letters or digits. */
export const Stage = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[a-z][a-z0-9]{0,15}$/u)),
  Schema.brand("Stage")
);

/** A parsed deployment stage. */
export type Stage = typeof Stage.Type;

/** A stack's name: a lowercase letter, then up to 31 lowercase letters, digits or hyphens. */
export const StackName = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[a-z][a-z0-9-]{0,31}$/u)),
  Schema.brand("StackName")
);

/** A parsed stack name. */
export type StackName = typeof StackName.Type;

/** A resource's logical id within its stack: a letter, then up to 63 letters or digits. */
export const LogicalId = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[A-Za-z][A-Za-z0-9]{0,63}$/u)),
  Schema.brand("LogicalId")
);

/** A parsed logical id. */
export type LogicalId = typeof LogicalId.Type;

/** The stack, stage and logical id that own a resource. A provider marks what it writes with them. */
export type Owner = {
  readonly stack: StackName;
  readonly stage: Stage;
  readonly id: LogicalId;
};

/** One property whose observed value differs from the desired one. */
export type Change = {
  /** Where the property sits, such as `properties.template.containers[0].image`. */
  readonly path: string;
  /**
   * The desired value as JSON text, or a description in words where the value is withheld, as an
   * environment variable's value always is.
   */
  readonly desired: string;
  /** The observed value as JSON text, `absent`, or a description in words where it is withheld. */
  readonly observed: string;
};

/** How the observed resource compares with the desired props. */
export type Diff =
  | { readonly _tag: "NoChange" }
  | { readonly _tag: "Changes"; readonly changes: readonly [Change, ...Change[]] };

/** Whether the observed resource carries this owner's marks. */
export type Ownership =
  | { readonly _tag: "Owned" }
  /** Another owner's, or nobody's. `reason` says which, for the plan. */
  | { readonly _tag: "Foreign"; readonly reason: string };

/** A resource as read, with its ownership. */
export type Observation<Observed> = {
  readonly observed: Observed;
  readonly ownership: Ownership;
};

/** Whether a deploy may take over a resource that another owner, or nobody, marked. */
export type ForeignPolicy = "refuse" | "adopt";

/** A deploy met a resource it does not own, and was not told to adopt it. It wrote nothing to it. */
export class ForeignResource extends Schema.TaggedError<ForeignResource>()("ForeignResource", {
  message: Schema.String,
  resource: Schema.String,
}) {}

/**
 * The refusal of a resource another owner, or nobody, marked.
 *
 * @param kind - The resource's kind, such as `Azure.ContainerApp`.
 * @param resource - The resource's name.
 * @param reason - Why it is foreign, as a clause such as `it carries no ownership tags`.
 * @returns The error.
 */
export function foreignResource(kind: string, resource: string, reason: string): ForeignResource {
  return new ForeignResource({
    message: `${kind} ${resource} already exists and this stack does not manage it, because ${reason}. The deploy changed nothing.`,
    resource,
  });
}

/** What a reconcile did. */
export type Applied = "Created" | "Updated" | "Unchanged";

/** What a reconcile did, and the resource as it saw it serve. */
export type Converged<Serving> = {
  readonly applied: Applied;
  readonly serving: Serving;
};

/** A labelled value from a read-back, such as `Latest revision` and its name. */
export type Fact = {
  readonly label: string;
  readonly value: string;
};

/**
 * How one kind of resource is read, compared and converged.
 *
 * @template Props - The desired props.
 * @template Observed - The resource as a plan reads it.
 * @template Serving - The resource as a reconcile last saw it, once it serves the props.
 * @template E - The provider's failures.
 * @template R - The services the provider needs.
 */
export type Provider<Props, Observed, Serving, E, R> = {
  /** The resource's kind, for reports, such as `Azure.ContainerApp`. */
  readonly kind: string;
  /** Reads the resource the props name. Absent is `undefined`. */
  readonly read: (props: Props, owner: Owner) => Effect.Effect<Observation<Observed> | undefined, E, R>;
  /** Compares the desired props with the observed resource, over the fields the provider manages. */
  readonly diff: (props: Props, owner: Owner, observed: Observed) => Diff;
  /**
   * Converges the resource on the props from whatever exists, and waits until it serves them. It
   * checks ownership against a fresh read before each write, and refuses a foreign resource unless
   * `foreign` is `adopt`. Safe to run again after a run that was cancelled mid-write.
   */
  readonly reconcile: (
    props: Props,
    owner: Owner,
    foreign: ForeignPolicy
  ) => Effect.Effect<Converged<Serving>, E | ForeignResource, R>;
  /** The facts a deploy reports, from what the reconcile saw serve. */
  readonly describe: (serving: Serving) => ReadonlyArray<Fact>;
};

/**
 * A resource of one stack and stage: its owner, its physical name, its desired props and the
 * provider that converges it.
 *
 * @template Props - The desired props.
 * @template Observed - The resource as a plan reads it.
 * @template Serving - The resource as a reconcile last saw it.
 * @template E - The provider's failures.
 * @template R - The services the provider needs.
 */
export type Resource<Props, Observed, Serving, E, R> = {
  readonly owner: Owner;
  /** The name the cloud knows the resource by. */
  readonly name: string;
  readonly props: Props;
  readonly provider: Provider<Props, Observed, Serving, E, R>;
};
