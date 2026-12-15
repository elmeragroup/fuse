import type { ReactElement, ReactNode } from "react";

import { ChartsBoard } from "../../../../studio/components/color/charts-board";
import { PairsBoard } from "../../../../studio/components/color/pairs-board";
import { PrimitivesBoard } from "../../../../studio/components/color/primitives-board";
import { SidebarBoard } from "../../../../studio/components/color/sidebar-board";
import { StatusBoard } from "../../../../studio/components/color/status-board";
import { SyntaxBoard } from "../../../../studio/components/color/syntax-board";
import { StudioArtboard } from "../../../../studio/components/studio-artboard";
import { studioPageMetadata } from "../../../../studio/components/studio-metadata";
import type { ArtboardScheme } from "../../../../studio/lib/documents";

export const metadata = studioPageMetadata("/studio/color");

const SCHEMES = ["light", "dark"] as const;

type SchemePairProps = {
  id: string;
  /** The board for one artboard. It takes the scheme the artboard is named for, to name its landmarks. */
  children: (scheme: ArtboardScheme) => ReactNode;
};

/** A board on its light artboard and its dark twin, `${id}-light` and `${id}-dark`. */
function SchemePair({ id, children }: SchemePairProps): ReactElement {
  return (
    <>
      {SCHEMES.map((scheme) => (
        <StudioArtboard key={scheme} id={`${id}-${scheme}`}>
          {children(scheme)}
        </StudioArtboard>
      ))}
    </>
  );
}

/**
 * The studio's Color page: the role pairs and status roles with live contrast, the chart,
 * sidebar and syntax colors, each in light and dark side by side, and the primitives. The
 * inspector leads with the color sections, and a pair's click opens its knob there.
 */
export default function StudioColorPage(): ReactElement {
  return (
    <>
      <SchemePair id="color-pairs">{(scheme) => <PairsBoard scheme={scheme} />}</SchemePair>
      <SchemePair id="color-status">{(scheme) => <StatusBoard scheme={scheme} />}</SchemePair>
      <StudioArtboard id="color-primitives">
        <PrimitivesBoard />
      </StudioArtboard>
      <SchemePair id="color-charts">{(scheme) => <ChartsBoard scheme={scheme} />}</SchemePair>
      <SchemePair id="color-sidebar">{(scheme) => <SidebarBoard scheme={scheme} />}</SchemePair>
      <SchemePair id="color-syntax">
        {/* Highlighted here, on the server: the highlighter stays out of the client graph. */}
        {() => <SyntaxBoard />}
      </SchemePair>
    </>
  );
}
