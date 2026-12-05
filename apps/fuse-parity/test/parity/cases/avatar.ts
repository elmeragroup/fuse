import { expect, vi } from "vitest";

import { AVATAR_BROKEN, AVATAR_PIXEL, mountAvatar } from "../../fixtures/effect/avatar";
import type { AvatarFixtureOptions } from "../../fixtures/effect/avatar";
import { renderAvatarOracle } from "../../fixtures/react/avatar";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set(["avatar-group", "avatar", "avatar-image", "avatar-fallback"]);

const STATES: ReadonlyArray<readonly [string, AvatarFixtureOptions, string]> = [
  ["fallback", { sources: [AVATAR_BROKEN, AVATAR_BROKEN] }, '[data-slot="avatar-fallback"]'],
  ["loaded", { sources: [AVATAR_PIXEL, AVATAR_BROKEN] }, '[data-slot="avatar-image"]'],
];

/** A group of two avatars, with the fallbacks and with one image loaded. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options, ready]) =>
    differenceCase(`Avatar ${state}`, `avatar/${state}`, async (compare) => {
      const { host: oracle } = renderAvatarOracle(options);
      const { host: effect } = mountAvatar(options);
      // A loaded image fades in, so each side is compared once its enter transition has started.
      await vi.waitFor(() => {
        expect(oracle.querySelector(ready)).not.toBeNull();
        expect(effect.querySelector(ready)).not.toBeNull();
        expect(oracle.querySelector("[data-starting-style]")).toBeNull();
        expect(effect.querySelector("[data-starting-style]")).toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
