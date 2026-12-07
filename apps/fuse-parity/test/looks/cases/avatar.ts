import { expect } from "vitest";

import { AVATAR_BROKEN, mountAvatar } from "../../fixtures/effect/avatar";
import { renderAvatarOracle } from "../../fixtures/react/avatar";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * A group of two avatars showing their initials. Zero differing pixels proves the renderers match,
 * not that either is styled, so the case first holds each avatar to the 32px circle and the group to
 * its overlap: a sheet that misses the classes leaves inline spans side by side.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "avatar-group",
      draw: (react, effect, theme) => {
        const options = { sources: [AVATAR_BROKEN, AVATAR_BROKEN] };
        const oracle = renderAvatarOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountAvatar(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="avatar-fallback"]',
      check: (sheet) => {
        for (const group of document.querySelectorAll('[data-slot="avatar-group"]')) {
          const [first, second] = [...group.querySelectorAll('[data-slot="avatar"]')].map((avatar) =>
            avatar.getBoundingClientRect()
          );
          if (first === undefined || second === undefined) throw new Error("expected two avatars");
          expect([first.width, first.height], `${sheet}: the 32px circle`).toEqual([32, 32]);
          expect(first.right - second.left, `${sheet}: the group's 8px overlap`).toBe(8);
        }
      },
    }),
  ],
};
