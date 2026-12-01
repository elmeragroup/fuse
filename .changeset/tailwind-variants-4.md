---
"@elmeragroup/fuse": patch
---

Fuse now depends on `tailwind-variants` `^4.1.0` instead of `^3.3.1`. Recipes use its `lite` entry,
which bundles no merge engine, and merge classes with the same tailwind-merge 3.7.1 instance that
`cn` uses. `tailwind-merge` and `clsx` stay dependencies, because Fuse passes its tailwind-merge
instance to tailwind-variants and `cn` joins classes with clsx.

tailwind-variants 3 merged recipe classes with its own copy of tailwind-merge. A bundle that loads
a recipe and `cn` no longer carries both engines: `buttonVariants` with `cn` drops from 23,566 to
16,783 bytes gzipped. A bundle that loads a recipe without `cn` can grow, because it now loads
tailwind-merge instead of that smaller copy: `badgeVariants` alone grows from 13,107 to 14,900
bytes gzipped.

Fuse compared every recipe under both versions, across its variants and a sample of consumer
classes. In that comparison, recipes return the classes they returned before, except where a
consumer class is passed to a recipe, for example `buttonVariants({ className })`, or through the
`className` of a component that hands it to its recipe, such as `<Accordion.Root className>`.
There a consumer class now removes an earlier class that sets one of its properties, as `cn`
already did for the other components. In each case Tailwind emits the removed class after the
consumer's, so the removed class used to override the consumer's on that property:

- An axis class removes a logical side of the same property: padding, margin, scroll padding,
  scroll margin, inset, border width or border color. `px-*` removes `ps-*` and `pe-*`, `py-*`
  removes `pbs-*` and `pbe-*`, `inset-x-*` removes `start-*` and `end-*`, and `border-x-*`
  removes `border-s-*` and `border-e-*`. With `className="pe-8 px-4"`, `buttonVariants` no longer
  returns `pe-8`.
- `sr-only` removes a class that sets position, size, padding, margin, overflow or white-space.
  In an `infodropdown` accordion, `<Accordion.Trigger className="sr-only">` no longer keeps the
  recipe's `relative`, so the trigger leaves the normal flow.
- `place-items-*`, `place-content-*` and `place-self-*` remove a class that sets one of their two
  properties, such as `items-*`, `justify-*` or `self-*`. With `className="place-items-start"`,
  `buttonVariants` no longer returns `items-center`.

To keep a class that the consumer class now removes, put it after the consumer class, as in
`px-4 pe-8` or `place-items-start items-center`.

`textFieldVariants().input()` and `textFieldVariants().label()` return `""` instead of `undefined`
when they have no classes. An element whose recipe slot has no classes, such as a `Calendar` grid
row, now renders an empty `class` attribute instead of none.

A recipe's types now come from tailwind-variants 4. A consumer that installs tailwind-variants 3
can still type props with `VariantProps<typeof buttonVariants>` and compose a recipe with
`tv({ extend: buttonVariants })`.
