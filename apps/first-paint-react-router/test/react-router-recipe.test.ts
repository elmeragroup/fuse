import path from "node:path";
import { fileURLToPath } from "node:url";

import { describeRecipeFixture } from "../../docs/test/host-recipe";

describeRecipeFixture("React Router fixture", {
  appRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  section: "react-router",
  files: ["app/root.tsx"],
});
