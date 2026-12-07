import { NordicGreenEnergyLogo as art } from "@elmeragroup/fuse-core/icons/art/nordic-green-energy-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const NordicGreenEnergyLogo = createLogo(
  createBespokeSvg(art.full, "NordicGreenEnergyLogoFull"),
  createBespokeSvg(art.mark, "NordicGreenEnergyLogoMark"),
  "NordicGreenEnergyLogo"
);
