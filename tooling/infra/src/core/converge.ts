/**
 * Plan and deploy one resource.
 *
 * `plan` reads the resource and compares it with the desired props. It writes nothing. `deploy`
 * acts on a plan. It refuses at once a resource the plan saw another owner hold, unless the caller
 * adopts it, then reconciles. The reconcile reads the resource again before each write and enforces
 * the same policy on what it finds then, so a resource that appears after the plan is never
 * overwritten without the caller's consent. The plan is for display; the reconcile decides.
 */

import * as Effect from "effect/Effect";

import { foreignResource } from "./resource.ts";
import type { Applied, Change, Fact, ForeignPolicy, ForeignResource, Owner, Resource } from "./resource.ts";

/** What a deploy would do to a resource. */
export type Plan =
  | { readonly _tag: "Create" }
  | { readonly _tag: "Update"; readonly changes: readonly [Change, ...Change[]] }
  | { readonly _tag: "NoChange" }
  /** The resource exists without this owner's marks. A deploy refuses it unless the caller adopts it. */
  | { readonly _tag: "Foreign"; readonly reason: string; readonly changes: ReadonlyArray<Change> };

/** A plan for one named resource. */
export type ResourcePlan = {
  readonly owner: Owner;
  readonly kind: string;
  readonly name: string;
  readonly plan: Plan;
};

/** What a deploy did, and the resource as the deploy saw it serve. */
export type Deployed = {
  readonly applied: Applied;
  readonly facts: ReadonlyArray<Fact>;
};

/**
 * Reads a resource and plans what a deploy would do. Writes nothing.
 *
 * @template Props - The desired props.
 * @template Observed - The resource as read.
 * @template Serving - The resource as a reconcile saw it serve.
 * @template E - The provider's failures.
 * @template R - The provider's services.
 * @param resource - The resource.
 * @returns The resource's plan.
 */
export function plan<Props, Observed, Serving, E, R>(
  resource: Resource<Props, Observed, Serving, E, R>
): Effect.Effect<ResourcePlan, E, R> {
  return Effect.gen(function* () {
    const { provider, props, owner } = resource;
    const found = yield* provider.read(props, owner);
    const planned = (verdict: Plan): ResourcePlan => ({
      owner,
      kind: provider.kind,
      name: resource.name,
      plan: verdict,
    });
    if (found === undefined) return planned({ _tag: "Create" });
    const diff = provider.diff(props, owner, found.observed);
    if (found.ownership._tag === "Foreign") {
      const changes = diff._tag === "Changes" ? diff.changes : [];
      return planned({ _tag: "Foreign", reason: found.ownership.reason, changes });
    }
    return planned(
      diff._tag === "Changes" ? { _tag: "Update", changes: diff.changes } : { _tag: "NoChange" }
    );
  }).pipe(Effect.withSpan("Infra.plan", { attributes: { resource: resource.name } }));
}

/**
 * Deploys a resource after the plan its caller printed. A plan that saw a foreign resource is
 * refused at once unless `foreign` is `adopt`; the reconcile enforces the same policy against a
 * fresh read before every write.
 *
 * @template Props - The desired props.
 * @template Observed - The resource as read.
 * @template Serving - The resource as a reconcile saw it serve.
 * @template E - The provider's failures.
 * @template R - The provider's services.
 * @param resource - The resource.
 * @param planned - The resource's plan, from `plan`.
 * @param foreign - Whether to adopt a resource another owner, or nobody, marked.
 * @returns What the deploy did and the facts of the resource as it served; fails with
 *   `ForeignResource` or the provider's failure.
 */
export function deploy<Props, Observed, Serving, E, R>(
  resource: Resource<Props, Observed, Serving, E, R>,
  planned: ResourcePlan,
  foreign: ForeignPolicy
): Effect.Effect<Deployed, E | ForeignResource, R> {
  return Effect.gen(function* () {
    const { provider, props, owner, name } = resource;
    if (planned.plan._tag === "Foreign" && foreign === "refuse") {
      return yield* foreignResource(provider.kind, name, planned.plan.reason);
    }
    const { applied, serving } = yield* provider.reconcile(props, owner, foreign);
    return { applied, facts: provider.describe(serving) };
  }).pipe(Effect.withSpan("Infra.deploy", { attributes: { resource: resource.name } }));
}
