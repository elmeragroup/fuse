import { FjordkraftForetagLogo as art } from "@elmeragroup/fuse-core/icons/art/fjordkraft-foretag-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const FjordkraftForetagLogo = createLogo(
  createBespokeSvg(art.full, "FjordkraftForetagLogoFull"),
  createBespokeSvg(art.mark, "FjordkraftForetagLogoMark"),
  "FjordkraftForetagLogo"
);
