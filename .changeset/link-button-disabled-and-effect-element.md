---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": minor
---

A `Link` rendered on a disabled button, or marked `aria-disabled="true"`, now dims to 50% and shows
the `not-allowed` cursor, as a disabled `Button` does. Before, it kept the pointer cursor and full
opacity.

A `Link` marked `aria-disabled="true"` now cancels its own activation, since a link takes no native
`disabled`. A click or a keyboard Enter neither follows the link nor runs `onClick`, and a
middle-click neither opens a new tab nor runs `onAuxClick`. In `@elmeragroup/fuse`, a handler set on
the `render` element itself still runs. In `@elmeragroup/fuse-effect`, the link sends no click
message. Keep click handlers off the link's children there: a child that handles its own click still
sends its message, and the link navigates.

In `@elmeragroup/fuse-effect`, `Link` takes a `<button>` builder as `element` for an action inside a
sentence, as in `Link(h, { element: h.button })`, and returns the `<button>` builder. The button
gets `type="button"` unless the element names its own type.

**Breaking:** in `@elmeragroup/fuse-effect`, `LinkOptions` now takes the builder's type. For an
anchor, replace `LinkOptions<Msg, R>` with `LinkOptions<typeof anchor>`, where `anchor` is the
builder passed as `element`. For a button, use `LinkOptions<typeof h.button>`. The `LinkElement`
type is gone. `Link` returns the type the builder's `attr` returns, so replace
`LinkElement<Msg, R>` with `ReturnType<typeof anchor.attr>`. Change `Link<Msg, R>(h, options)` to
`Link(h, options)` so TypeScript infers the builder's type. `Link<Msg>(h)` still compiles. If
`options` can include an element builder, change `Link<Msg>(h, options)` to `Link(h, options)` too.
`Link` now takes the full `h` as its first argument, so change a helper that accepts only `{ a }` to
take `Html.H<Msg>`. Options that are either an object with `element` or `undefined`, such as
`wide ? { element: h.a } : undefined`, no longer compile, so pass `{}` in place of `undefined`.
