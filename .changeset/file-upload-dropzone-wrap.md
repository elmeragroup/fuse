---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `FileUpload.Description` inside a `FileUpload.Dropzone` now moves below the trigger when the
zone is too narrow for both, and a file name with no spaces breaks inside the zone's border.

A Description directly in the Dropzone now grows only up to its text's width, so one given `flex-1`
or `grow` to push the trigger to the zone's end also needs `max-w-none`. A Description inside an
element of the consumer's own can now move below the trigger; give that element
`min-w-0 grow basis-40 max-w-max` to keep it beside the trigger while it fits.
