import { beforeEach } from "vitest";
import { commands } from "vitest/browser";

import "./pointer-press";

// Playwright keeps the mouse where the last test left it, even across files on the same page.
// On its next hover update Chromium can send pointerenter to a popup that opened under the
// resting mouse. A toast stack can then expand or a menu's search field can take focus back.
// Start off the page so only a test's own pointer moves can trigger hover.
beforeEach(() => commands.parkPointer());
