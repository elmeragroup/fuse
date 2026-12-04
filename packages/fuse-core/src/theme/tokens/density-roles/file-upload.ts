import type { DensityRoleModule } from "../density-role";

/** The density roles of FileUpload's parts. */
export const density: DensityRoleModule = {
  order: 305,
  parts: {
    "file-upload": "surface",
    "file-upload-dropzone": "surface",
    "file-upload-trigger": "control",
    "file-upload-description": "label",
  },
};
