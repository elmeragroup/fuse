---
"@elmeragroup/fuse": patch
---

Several components no longer react to an event as if a pending transition had already changed their props. This happened when React had started to render the transition and it was still waiting, or was dropped. `ConfirmButton` could stay armed after Escape or blur, so the next press confirmed. `SkeletonReveal` could mount its content over and over, which lost typed text, and never call `onReveal`. A form reset could empty a `PhoneNumberField` that has a `defaultValue`. `FileUpload` could keep its drop highlight, `Command` could move focus back to its input, and a chart point losing focus could take another point's name.
