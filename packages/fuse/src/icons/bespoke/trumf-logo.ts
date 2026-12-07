import { TrumfLogo as art } from "@elmeragroup/fuse-core/icons/art/trumf-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const TrumfLogo = createLogo(
  createBespokeSvg(art.full, "TrumfLogoFull"),
  createBespokeSvg(art.mark, "TrumfLogoMark"),
  "TrumfLogo"
);
