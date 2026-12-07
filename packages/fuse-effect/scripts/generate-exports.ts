/** `generate:exports`: writes the root barrel and `package.json#exports` from the entries in `src`. */
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";

import { writeExports } from "./exports.ts";
import { packageRoot } from "./manifest.ts";

writeExports(packageRoot).pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
