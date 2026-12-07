import type { FileDrop as KitFileDrop } from "effect/ui/kit";

import type { FileUploadParts } from "../../src/file-upload";
import type { KitParts, Same } from "./same-signature";

// FileUpload keeps the kit's `root` and `trigger` under their names and with their signatures, the
// trigger drawn by Fuse's intake in place of the kit's, so a consumer composes them as the kit
// documents, such as
// `upload.trigger(field.control(h.button))`. Oracle: the kit's parts.
type Parts = [FileUploadParts<"pressed">, KitParts<typeof KitFileDrop>];
export const fileUploadPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "root">,
  Same<Parts[0], Parts[1], "trigger">,
  Same<Parts[0], Parts[1], "dragOver">,
  Same<Parts[0], Parts[1], "disabled">,
] = [true, true, true, true];
