---
"@elmeragroup/fuse-effect": minor
---

`Dialog` gives its view a `footer` part, React Fuse's `Dialog.Footer` for Effect UI. Draw it on
the consumer's `h.div`: it lays the dialog's actions out as React Fuse's footer does, stacked on
narrow screens and in a row at the popup's end from `sm`. With `showCloseButton`, it draws an
outline close button after the consumer's children, which closes the dialog as the `close` part
does. Its text is `closeLabel` when given, else the `close` string in the dialog's `locale`, else in
the nearest `LocaleProvider`'s locale, else in `en-US`. The corner close button and the footer close
button can both show.

**Breaking:** `DialogParts<Msg>` now requires `footer`, which `CommandDialog`'s parts do not have, so
a helper typed with `DialogParts<Msg>` no longer accepts `CommandDialog`'s parts. Type such a helper
with the parts it draws, such as `Pick<DialogParts<Msg>, "header" | "title">`.
