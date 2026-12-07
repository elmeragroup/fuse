import { GudbrandsdalEnergiLogo as art } from "@elmeragroup/fuse-core/icons/art/gudbrandsdal-energi-logo";

import { createBespokeSvg } from "../create-bespoke-svg";
import { createLogo } from "../create-logo";

export const GudbrandsdalEnergiLogo = createLogo(
  createBespokeSvg(art.full, "GudbrandsdalEnergiLogoFull"),
  createBespokeSvg(art.mark, "GudbrandsdalEnergiLogoMark"),
  "GudbrandsdalEnergiLogo"
);
