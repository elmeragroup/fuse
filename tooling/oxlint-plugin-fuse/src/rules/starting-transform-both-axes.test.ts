import { ruleTester } from "../rule-tester.ts";
import { startingTransformBothAxes } from "./starting-transform-both-axes.ts";

ruleTester.run("starting-transform-both-axes", startingTransformBothAxes, {
  valid: [
    'const root = "motion-safe:starting:translate-0 motion-safe:starting:-translate-y-1.5";',
    'const root = "starting:scale-100 starting:scale-x-95 starting:translate-[2px] starting:translate-z-1";',
    // The both-axes class may carry fewer variants, since it then applies wherever the axis does.
    'const root = "starting:translate-0 motion-safe:starting:data-[side=top]:translate-y-2";',
    // A merge call's arguments are one class list.
    'const root = cn("motion-safe:starting:translate-0", "motion-safe:starting:data-[side=left]:translate-x-2");',
    'const root = ["starting:-translate-full", cond ? "starting:translate-x-2" : ""];',
    // An Effect UI builder's `.class(...)` call is one class list.
    'const root = h.div.class(cn("starting:scale-100", "starting:scale-y-90"));',
    // Two one-axis classes that set both axes between them.
    'const root = "starting:translate-x-2 starting:-translate-y-1";',
    // Base UI's data attributes and plain rest states are ordinary rules, where WebKit applies the initial value.
    'const root = "data-starting-style:translate-y-2 translate-x-1 hover:scale-x-110";',
    // `rotate` and `skew` write `transform` with empty fallbacks, so an unset axis is valid.
    'const root = "starting:rotate-x-12 starting:skew-y-2";',
    { code: 'const root = "starting:translate-y-1";', filename: "item.test.tsx" },
    // A class inside a branch arm counts the classes outside the branch, and those beside it in its arm.
    'const root = cn("starting:translate-0", open ? "starting:translate-y-2" : "starting:-translate-x-2");',
    'const root = cn(open && ["starting:translate-0", "starting:translate-y-2"]);',
    "const root = `starting:translate-0 ${open ? `starting:scale-100 starting:scale-y-90` : ``} starting:translate-x-1`;",
    // Classes on the same children cover each other, under the same variants or fewer at each level.
    'const root = "*:starting:translate-0 *:starting:translate-y-2";',
    'const root = "*:starting:translate-0 hover:*:data-open:starting:translate-y-2";',
  ],
  invalid: [
    { code: 'const root = "starting:translate-y-2";', errors: [{ messageId: "oneAxis" }] },
    {
      code: 'const root = "starting:opacity-0 motion-safe:starting:-translate-x-1";',
      errors: [{ messageId: "oneAxis" }],
    },
    { code: 'const root = "starting:scale-x-95 starting:scale-z-90";', errors: 2 },
    { code: 'const root = "starting:!translate-y-2";', errors: [{ messageId: "oneAxis" }] },
    // A both-axes class for the other property does not cover this one.
    { code: 'const root = "starting:scale-95 starting:translate-y-2";', errors: [{ messageId: "oneAxis" }] },
    // `none` and `3d` set no axis variable.
    {
      code: 'const root = "starting:translate-none starting:translate-3d starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    // A both-axes class under a variant the one-axis class lacks does not apply wherever it does.
    {
      code: 'const root = "data-[side=top]:starting:translate-0 starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    // Separate slots of a recipe are separate class lists.
    {
      code: 'const slots = { root: "starting:translate-0", content: "starting:translate-y-2" };',
      errors: [{ messageId: "oneAxis" }],
    },
    { code: "const root = `starting:translate-x-1 ${base}`;", errors: [{ messageId: "oneAxis" }] },
    // A view's `.children(...)` holds several elements, each with a class list of its own.
    {
      code: 'const view = h.div.children(h.span.class("starting:translate-0"), h.span.class("starting:translate-y-2"));',
      errors: [{ messageId: "oneAxis" }],
    },
    // A call other than a merge function does not join its arguments.
    {
      code: 'const root = pick("starting:translate-0", "starting:translate-y-2");',
      errors: [{ messageId: "oneAxis" }],
    },
    // The other axis under a variant this class lacks leaves it unset here; the y class is covered.
    {
      code: 'const root = "starting:translate-x-2 starting:data-[side=top]:translate-y-2";',
      errors: [{ message: /`starting:translate-x-2`/u }],
    },
    { code: 'const root = "starting:translate-z-2";', errors: [{ messageId: "oneAxis" }] },
    // The arms of a branch never render together, so a both-axes class in one covers nothing in the other.
    {
      code: 'const root = cn(open ? "starting:translate-0" : "starting:translate-y-2");',
      errors: [{ messageId: "oneAxis" }],
    },
    // A class behind `&&` or `||` may be left out, so it covers no class outside it.
    {
      code: 'const root = cn(open && "starting:translate-0", "starting:translate-y-2");',
      errors: [{ messageId: "oneAxis" }],
    },
    {
      code: 'const root = ["starting:translate-y-2", custom || "starting:translate-0"];',
      errors: [{ messageId: "oneAxis" }],
    },
    // An object key renders only while its value holds.
    {
      code: 'const root = cn({ "starting:translate-0": open }, "starting:translate-y-2");',
      errors: [{ messageId: "oneAxis" }],
    },
    // A call other than a merge function inside a class list is not part of it.
    {
      code: 'const root = cn(pick("starting:translate-0"), "starting:translate-y-2");',
      errors: [{ messageId: "oneAxis" }],
    },
    // `*:` moves the class to the children, which the element's own both-axes class does not reach.
    {
      code: 'const root = "starting:translate-0 *:starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    {
      code: 'const root = "*:starting:translate-0 **:starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    // A condition on the children does not hold on the element, and the other way round.
    {
      code: 'const root = "hover:*:starting:translate-0 *:starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    {
      code: 'const root = "*:hover:starting:translate-0 *:starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
    {
      code: 'const root = "starting:translate-0 [&>svg]:starting:translate-y-2";',
      errors: [{ messageId: "oneAxis" }],
    },
  ],
});
