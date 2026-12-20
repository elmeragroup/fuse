import type { DensityRoleModule } from "../density-role";

/** The density roles of Item's parts. */
export const density: DensityRoleModule = {
  order: 360,
  parts: {
    item: "surface",
    "item-group": "surface",
    "item-group[data-variant=compact]": "layout",
    "item-group[data-direction=vertical]": "layout",
    "item-separator": "fixed",
    "item-listitem": "layout",
    // Alert.Root's icon media beside a title or a description is one line of its title tall, a
    // line of the label text: the described-row condition of Item.Media's own line rule, and the
    // title-only row's strut from `items-alert` in fuse.css.
    "item-media:where([data-alert]:has(> [data-slot=item-content] > :is([data-slot=item-title], [data-slot=item-description])) > *)":
      "label",
    "item-media": "fixed",
    "item-content": "layout",
    // Alert.Title and Alert.Description read the label text in Alert.Root's content.
    "item-title:where([data-alert] > [data-slot=item-content] > *)": "label",
    "item-title": "fixed",
    "item-description:where([data-alert] > [data-slot=item-content] > *)": "label",
    "item-description": "fixed",
    "item-actions": "layout",
    // SelectionItem.Actions is one first line of its row tall, a line of the label text.
    "item-actions:where([data-selection-item] > label *)": "label",
    "item-header": "layout",
    "item-footer": "layout",
    "item-footer-content": "layout",
  },
};
