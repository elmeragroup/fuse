---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The `Separator` docs say how to draw a horizontal line on each side of a label in a flex row, such as "or continue with": add `data-horizontal:flex-1` to each line. A host on the prebuilt `styles.css` whose own Tailwind build does not import the package's CSS entry adds `data-[orientation=horizontal]:flex-1!` instead. The two lines then share the room the label leaves. Without it, each line takes the full width of the row and squeezes the label.
