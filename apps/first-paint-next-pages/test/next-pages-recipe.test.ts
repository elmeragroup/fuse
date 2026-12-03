import path from "node:path";
import { fileURLToPath } from "node:url";

import { describeRecipeFixture } from "../../docs/test/host-recipe";

describeRecipeFixture("Next Pages fixture", {
  appRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  section: "next-pages",
  files: ["pages/_app.tsx", "pages/_document.tsx"],
});
