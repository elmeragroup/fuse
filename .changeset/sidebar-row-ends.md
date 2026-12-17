---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Sidebar` menu row no longer draws its `MenuBadge` or `MenuAction` over its label, and a
`GroupLabel` no longer runs under its `GroupAction`. A menu row with a `MenuBadge` reserves the
badge's own width, measured once the badge is in the page, so the label truncates before the count.
A label that ended within the badge's width of the row's end now truncates. Until the page measures
the badge, as in the server's HTML, the row reserves the badge's 3rem cap, so a label that fits
beside the measured badge but not beside the cap truncates until the badge is measured. A badge is
at most 3rem wide. A wider badge clips at its sides, and a wider count of text alone ends in an
ellipsis. Render the `MenuBadge` directly inside the `MenuItem`, because the row reserves no room
for a badge inside a wrapper. To give the badge a fixed room instead, such as one wider than 3rem,
set `--menu-badge-room` on the `MenuItem`. In a row with both a `MenuAction` and a `MenuBadge`, the
badge sits before the action instead of under it. A long `GroupLabel` of text alone, or of text in a
`span`, truncates to one line and stops before its `GroupAction`, also when the action sits inside a
wrapper, such as a dropdown menu's trigger. Put text beside an icon or a chevron in a `span`, which
truncates. The badge, the menu action, the group action and the end padding use logical sides, so
they mirror in a right-to-left document.

The mobile `Sidebar` Sheet is now 18rem wide, its `--sidebar-width`, instead of filling a phone.
Below 640px it leaves at least 3rem of the viewport to tap. In the collapsed icon rail, a
`size="lg"` row whose first child is an `svg` icon centers that icon and hides its label, as the
other sizes do. A `showOnHover` `MenuAction` stays visible on a device whose primary pointer cannot
hover, such as a touch screen.
