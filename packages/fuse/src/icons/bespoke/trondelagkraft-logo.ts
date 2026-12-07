import { TrondelagkraftLogo as art } from "@elmeragroup/fuse-core/icons/art/trondelagkraft-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const TrondelagkraftLogo = createLogo(
  createBespokeSvg(art.full, "TrondelagkraftLogoFull"),
  createBespokeSvg(art.mark, "TrondelagkraftLogoMark"),
  "TrondelagkraftLogo"
);
