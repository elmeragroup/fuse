---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`ButtonGroup.Text`, and `ButtonGroupText` in `@elmeragroup/fuse-effect`, stay on one line in a
horizontal group, like a one-line Button, so a group wider than its container no longer grows
several lines tall. Keep the text short, because a long text beside a field takes the field's
room. Add `whitespace-normal` to let it wrap. In a vertical group the text still wraps.
