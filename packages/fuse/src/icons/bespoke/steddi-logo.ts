import { SteddiLogo as art } from "@elmeragroup/fuse-core/icons/art/steddi-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const SteddiLogo = createLogo(
  createBespokeSvg(art.full, "SteddiLogoFull"),
  createBespokeSvg(art.mark, "SteddiLogoMark"),
  "SteddiLogo"
);
