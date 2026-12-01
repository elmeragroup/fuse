---
"@elmeragroup/fuse": patch
---

A font-size utility such as `text-sm` in a component's `className` removes the component's `leading-*` class again, on parts that merge `className` with their own classes. Under tailwind-merge 3.7.1 the merge kept the component's `leading-*` beside the consumer's size, so `<Button className="text-sm">` and `<Field.Label className="text-sm">` rendered 14px text on a 24px line at comfortable density. They now render on a 20px line, as with 3.7.0. Fuse's merge config states the font-size and line-height conflict itself, so the result holds on every 3.x release of tailwind-merge. As before, the removal applies to classes under the same variant, so a consumer's `md:text-sm` leaves the component's unprefixed `leading-*` in place, and a consumer `leading-*` after the size still sets the line height. The published `tailwind-merge` range moves to `^3.7.1`.
