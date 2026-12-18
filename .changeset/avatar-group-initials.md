---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

In an `Avatar.Group`, initials no longer go under the next avatar. Each avatar overlaps its neighbor by 4px instead of 8px. The group sets initials on one line at 12px, scaled from the avatar's 14px text, and centers the initials of every avatar but the last in the part that stays visible, mirrored in a right-to-left row. A single avatar is unchanged.
