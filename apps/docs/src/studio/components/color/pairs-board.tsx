import type { ReactElement } from "react";

import { Heading } from "@elmeragroup/fuse/heading";
import { Text } from "@elmeragroup/fuse/text";

import { tv } from "../../../lib/tv";
import { ROLE_TILES } from "../../lib/color-roles";
import type { ArtboardScheme } from "../../lib/documents";
import { PairTile } from "./pair-tile";

const pairsBoard = tv({
  slots: {
    root: "flex flex-col gap-8 p-8",
    section: "flex flex-col gap-3",
    tiles: "grid grid-cols-4 gap-x-3 gap-y-5",
  },
});

const styles = pairsBoard();

const GROUPS = [
  { title: "Surfaces", tiles: ROLE_TILES.surfaces },
  { title: "Actions", tiles: ROLE_TILES.actions },
] as const;

export type PairsBoardProps = {
  /**
   * The scheme the board's artboard is named for and opens in. Each landmark here is named for
   * that artboard, so the light board's landmarks and its dark twin's differ in a landmark list.
   * The name holds when the reader switches the artboard's scheme, because the artboard keeps its
   * name.
   */
  scheme: ArtboardScheme;
};

/**
 * Every surface and action role with its foreground, and its soft form beside it, each marked
 * with the contrast of the colors the browser resolved here. A text-grade pair needs 4.5:1;
 * `feature-foreground` is decorative, so its pair shows the ratio and never fails.
 */
export function PairsBoard({ scheme }: PairsBoardProps): ReactElement {
  return (
    <div className={styles.root()}>
      <Text variant="muted">Select a pair to edit its role. Its knob opens in the inspector.</Text>
      {GROUPS.map(({ title, tiles }) => (
        <section key={title} className={styles.section()} aria-label={`${title} on the ${scheme} artboard`}>
          <Heading level={2} size="lg">
            {title}
          </Heading>
          <div className={styles.tiles()}>
            {tiles.map((tile) => (
              <PairTile key={tile.role} tile={tile} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
