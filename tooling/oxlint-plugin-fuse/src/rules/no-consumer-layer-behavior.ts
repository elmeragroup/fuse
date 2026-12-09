import type { Rule } from "@oxlint/plugins";

import { memberProperty } from "../ast-names.ts";
import { unwrap } from "../ast-walk.ts";
import { makeOriginResolver } from "../effect-ui.ts";

/** The behavior this rule guards: a mount and an event handler. */
const BEHAVIOR: ReadonlySet<string> = new Set(["onMount", "on"]);

/**
 * A plain function cannot give a builder a layer of its own: a mount or a handler it adds with
 * `onMount` or `on` lands in the consumer's own slot, so it throws on the consumer's mount, replaces
 * the consumer's handler, or is replaced by it. A Fuse wrapper adds behavior to a consumer's builder
 * through `Html.component` and `p.part`, whose layer Effect UI merges beside the consumer's. A
 * builder Fuse made itself, such as `h.div`, takes `onMount` and `on` directly.
 *
 * Scope: `x.onMount(…)` and `x.on(…)` where `x` resolves to the consumer's builder, by the steps of
 * `makeOriginResolver` in `effect-ui.ts`. It follows fluent calls, calls that return the builder
 * they take, branches, `const`s and destructured keys by their source property, and allows the
 * builder a `p.part` decoration of an `Html.component`'s `make` takes, inline or named, and a
 * builder Fuse made, such as one from the view helper. An
 * `onMount` on any other parameter is reported, since only a builder has `onMount`. An `on` on a
 * parameter is reported only with evidence that it is a builder: a view-value type, a builder-only
 * method or a bridge helper on its way, an `element` key, or a `forward` hook, since `on` is a
 * common method name on values that are not builders, such as an event emitter.
 */
export const noConsumerLayerBehavior: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `onMount` and `on` on a consumer's builder outside a `p.part` layer of Fuse's own.",
    },
    messages: {
      consumer:
        "Add `{{method}}` in a layer of Fuse's own: wrap the consumer's builder with `Html.component` and `p.part`. On the consumer's own slot it throws on, replaces or is replaced by the consumer's `{{method}}`.",
    },
    schema: [],
  },
  create(context) {
    const originOf = makeOriginResolver(context);
    return {
      CallExpression(node) {
        const callee = unwrap(node.callee);
        const method = memberProperty(callee);
        if (callee.type !== "MemberExpression" || method === undefined || !BEHAVIOR.has(method)) return;
        const origin = originOf(callee.object);
        if (origin === "consumer" || (origin === "parameter" && method === "onMount"))
          context.report({ node: callee.property, messageId: "consumer", data: { method } });
      },
    };
  },
};
