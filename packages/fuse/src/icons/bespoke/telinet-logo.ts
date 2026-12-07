import { TelinetLogo as art } from "@elmeragroup/fuse-core/icons/art/telinet-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const TelinetLogo = createLogo(
  createBespokeSvg(art.full, "TelinetLogoFull"),
  createBespokeSvg(art.mark, "TelinetLogoMark"),
  "TelinetLogo"
);
