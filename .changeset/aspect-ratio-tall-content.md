---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

AspectRatio keeps its ratio when its content is taller than the frame. A tall child used to stretch the frame, such as a 200px wide 16:9 frame to 162px. Each direct child is now at most the frame's height and clips what draws past its own box, so the content no longer paints over the element after it, and a focused child that fills the frame still shows its whole focus ring. A child also clips what its descendants draw past its box, such as the ring of a Button inside a wrapper `div`, so give that child `overflow-visible` to show it. A direct `img` or `video` covers its box, cropped, so a `w-full` image taller than the frame is no longer squashed. A frame in a fixed-height flex column keeps its ratio. Text with no element around it still grows the frame, and so does a tall child in a flex column. A consumer's `max-h-*`, `overflow-*` or `object-*` class on a child replaces these defaults.
