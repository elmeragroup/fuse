import { FjordkraftLogo as art } from "@elmeragroup/fuse-core/icons/art/fjordkraft-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const FjordkraftLogo = createLogo(
  createBespokeSvg(art.full, "FjordkraftLogoFull"),
  createBespokeSvg(art.mark, "FjordkraftLogoMark"),
  "FjordkraftLogo"
);
