/**
 * Fuse's illustrations for Effect UI, drawn from core's data as React Fuse's
 * `@elmeragroup/fuse/illustrations` draws them. Each takes a drawn asset's options: the caller's
 * `<svg>`, its accessible name and a key for repeated instances.
 */
import { FkasMeter as fkasMeter } from "@elmeragroup/fuse-core/illustrations/fkas-meter";

import { bespokeSvg } from "./internal/bespoke-svg";

export type { BespokeSvgOptions as IllustrationOptions } from "./internal/bespoke-svg";

/** Fjordkraft's meter illustration. */
export const FkasMeter = /* @__PURE__ */ bespokeSvg(fkasMeter);
