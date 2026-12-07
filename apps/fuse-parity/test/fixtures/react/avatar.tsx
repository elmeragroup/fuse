import { Avatar } from "@elmeragroup/fuse/avatar";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { AvatarFixtureOptions } from "../effect/avatar";
import { renderIn } from "../render-in";

// React Fuse drawing the avatars of `../effect/avatar.ts`.

/**
 * Renders React Fuse's Avatar group, as `mountAvatar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAvatarOracle = (options: AvatarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <Avatar.Group>
      {options.sources.map((src, index) => (
        <Avatar.Root key={index}>
          <Avatar.Image src={src} alt="Ada Lovelace" />
          <Avatar.Fallback>AL</Avatar.Fallback>
        </Avatar.Root>
      ))}
    </Avatar.Group>,
    theme
  );
