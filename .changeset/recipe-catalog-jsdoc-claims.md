---
"@elmeragroup/fuse": patch
---

The JSDoc of the recipes for the Field parts, `FieldFrame`, `Checkbox`, `RadioGroupItem`, `Radio`
and `AlertDialog` no longer says that the workspace-only recipe catalog re-exports them. Since
#932 the catalog re-exports only the recipes the Figma kit imports, so these claims were false.
