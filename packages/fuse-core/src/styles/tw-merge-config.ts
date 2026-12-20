/**
 * The tailwind-merge extension behind `twMerge` in `tw-merge.ts`, the instance `cn` and `tv` share.
 * `rounded-inner` and `mark-fill-*` are Fuse utilities from fuse.css. Registering `inner` as a
 * radius value puts it in the `rounded-*` conflict group, so a consumer's `rounded-*` class
 * replaces it. Adding `mark-fill-*` to the background-color group does the same for a
 * consumer's `bg-*` class. It stays apart from the instance so a test can build an engine from
 * the extension alone.
 */
export const twMergeConfig = {
  extend: {
    theme: { radius: ["inner"] },
    // tailwind-merge passes the part after `mark-fill-`, without an opacity modifier. Tailwind
    // emits the class only for a `--color-*` theme name, so any value belongs to the group.
    // `h-button` and `whitespace-button` are Button's line-mode utilities in fuse.css, and
    // `h-toggle` and `whitespace-toggle` Toggle's. Filing them with `h-*` and `whitespace-*` lets a
    // consumer's height, `size-*` or white space replace them. `items-alert` is Alert's row
    // alignment, filed with `items-*` so it replaces Item's `items-center` and a consumer's
    // `items-*` replaces it.
    classGroups: {
      "align-items": [{ items: ["alert"] }],
      "bg-color": [{ "mark-fill": [(value: string) => value !== ""] }],
      h: [{ h: ["button", "toggle"] }],
      whitespace: [{ whitespace: ["button", "toggle"] }],
    },
    // The control type contract in `control-size-md.ts` needs a consumer's font-size utility to
    // remove the recipe's `leading-*`. Tailwind v4 keeps a line height set apart from the size, and
    // tailwind-merge 3.7.1 followed it. 3.7.2 restores the conflict only until its next major
    // release, so Fuse states it here.
    conflictingClassGroups: { "font-size": ["leading"] as const },
  },
};
