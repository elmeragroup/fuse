import { ElmeraGroupLogo as art } from "@elmeragroup/fuse-core/icons/art/elmera-group-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const ElmeraGroupLogo = createLogo(
  createBespokeSvg(art.full, "ElmeraGroupLogoFull"),
  createBespokeSvg(art.mark, "ElmeraGroupLogoMark"),
  "ElmeraGroupLogo"
);
