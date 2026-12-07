import type { DensityRoleModule } from "../density-role";

/** The density roles of Attachment's parts. */
export const density: DensityRoleModule = {
  order: 50,
  parts: {
    attachment: "surface",
    "attachment-group": "layout",
    "attachment-group-viewport": "layout",
    "attachment-group-focus-indicator": "fixed",
    "attachment-group-list": "surface",
    "attachment-media": "fixed",
    "attachment-aspect-ratio": "layout",
    "attachment-content": "layout",
    "attachment-title": "fixed",
    "attachment-description": "fixed",
    "attachment-actions": "layout",
    "attachment-action": "control",
    "attachment-trigger": "layout",
    // `Dialog.Trigger render={<Attachment.Trigger />}` writes the dialog's slot onto the trigger,
    // which covers the attachment and reads no control metric.
    "dialog-trigger:where([data-slot=attachment] > *)": "layout",
  },
};
