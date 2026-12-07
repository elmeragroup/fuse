import type { ReactElement } from "react";

import { PartyingFace } from "@elmeragroup/fuse/emoji";
import * as Icons from "@elmeragroup/fuse/icons";
import { FkasMeter } from "@elmeragroup/fuse/illustrations";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the artwork of `../effect/artwork.ts`.

/** React Fuse drawing what `mountArtwork` draws. */
export const renderArtworkOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div
      data-testid="artwork"
      style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
      <Icons.CaretDown weight="regular" className="size-6" />
      <Icons.CaretDown className="size-6" />
      <Icons.CaretDown weight="fill" className="size-6" />
      <Icons.Check title="Done" className="size-6" />
      <Icons.ArrowRight mirrored className="size-6" />
      <Icons.Signing />
      <Icons.GudbrandsdalEnergiLogo variant="mark" className="size-12" />
      <Icons.BrandLogo brand="fkas" variant="mark" className="size-10" />
      <PartyingFace label="Party" className="size-8" />
      <FkasMeter />
    </div>,
    theme
  );

function Defs(): ReactElement {
  return (
    <>
      <Icons.Contract />
      <Icons.GudbrandsdalEnergiLogo variant="mark" className="size-12" />
      <FkasMeter />
    </>
  );
}

/** React Fuse drawing what `mountDefs` draws. */
export const renderDefsOracle = (hiddenFirst: boolean, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      {hiddenFirst ? (
        <div style={{ display: "none" }}>
          <Defs />
        </div>
      ) : null}
      <div data-testid="defs">
        <Defs />
      </div>
    </div>,
    theme
  );
