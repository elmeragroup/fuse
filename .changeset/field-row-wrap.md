---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Long radio labels wrap inside their row, and a `Field.Set` stays inside its container instead of growing to fit its widest child. Radios, checkboxes and switches sit on the first line of a wrapped label. In a horizontal field, a one-line label and its checkbox, switch or radio now sit at the top of a row that a taller part, such as a button, makes taller. An error or description placed directly in `Field.Root` takes a full line below the label and the control, and the label and the control may then take a line each. A text control sized with a width class, such as `className="w-10"`, keeps that width beside such a message. One sized with a breakpoint class, an inline style or the app's own CSS grows to fill the line unless a `max-width` caps it.
