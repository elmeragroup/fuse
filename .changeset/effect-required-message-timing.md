---
"@elmeragroup/fuse-effect": patch
---

The `TextField` and `TextareaField` docs now explain when an empty required field shows its
missing-value message. With `invalid` set and no `errorMessage`, an enabled field shows it at
once in Effect UI. React Fuse waits for Base UI to validate the field.
