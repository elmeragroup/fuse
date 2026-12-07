import type { Popover as KitPopover } from "effect/ui/kit";

import type { TourDefinition } from "@elmeragroup/fuse-core/components/tour/tour-definition";
import type { TourRecord } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type {
  TourPendingStep,
  TourSessionState,
  TourShownStep,
} from "@elmeragroup/fuse-core/components/tour/tour-session";

import type {
  TourDefinitionSchema,
  TourPendingStepSchema,
  TourRecordSchema,
  TourSession,
  TourShownStepSchema,
} from "../../src/internal/tour-schema";
import type { TourPopupParts } from "../../src/tour";
import type { Exactly, KitParts, Same } from "./same-signature";

// TourPopup keeps the kit popover's skeleton parts under their names and with their signatures, so a
// consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [TourPopupParts<"pressed">, KitParts<typeof KitPopover>];
export const tourPopupPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "portal">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "initialFocus">,
  Same<Parts[0], Parts[1], "finalFocus">,
] = [true, true, true, true, true];

// The session the consumer's Model holds passes through core's transitions unchanged. Oracle: core's
// own types, which React Fuse's controller applies.
export const tourSchemasAreCoresTypes: [
  Exactly<typeof TourRecordSchema.Type, TourRecord>,
  Exactly<typeof TourShownStepSchema.Type, TourShownStep>,
  Exactly<typeof TourPendingStepSchema.Type, TourPendingStep>,
  Exactly<typeof TourSession.Type, TourSessionState>,
  Exactly<typeof TourDefinitionSchema.Type, TourDefinition>,
] = [true, true, true, true, true];
