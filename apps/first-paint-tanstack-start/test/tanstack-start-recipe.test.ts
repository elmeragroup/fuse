import path from "node:path";
import { fileURLToPath } from "node:url";

import { describeRecipeFixture } from "../../docs/test/host-recipe";

describeRecipeFixture("TanStack Start fixture", {
  appRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  section: "tanstack-start",
  files: ["src/routes/__root.tsx", "src/root-document.tsx"],
});
