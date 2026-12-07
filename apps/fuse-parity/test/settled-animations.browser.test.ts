import { afterEach, expect, it } from "vitest";

import { animationsSettled } from "./settled-animations";

afterEach(() => {
  document.body.replaceChildren();
});

// A spinner beside a fade: the wait returns once the fade has finished, while the spinner still
// runs, as the looks and parity waits need when a case draws a Loader.
it("waits for the animations that end and not for an endless one", async () => {
  const spinner = document.body.appendChild(document.createElement("div"));
  const fade = document.body.appendChild(document.createElement("div"));
  const spin = spinner.animate([{ rotate: "0turn" }, { rotate: "1turn" }], {
    duration: 100,
    iterations: Infinity,
  });
  const fading = fade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100 });
  await animationsSettled();
  expect(fading.playState).toBe("finished");
  expect(spin.playState).toBe("running");
});
