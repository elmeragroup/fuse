---
"@elmeragroup/fuse-effect": patch
---

`Alert.Root` draws no action button when the action's label is `null`, `undefined`, `false` or `""`, as React Fuse's `Alert` does for an empty `actionLabel`. Such an alert used to end in a blank button with no accessible name.
