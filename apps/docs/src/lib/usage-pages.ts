/**
 * The component pages that also have a Usage tab.
 *
 * A component page is the Code tab: the import, the demos, the API reference and the tokens, with
 * no prose. A component listed here also has a Usage tab at `/components/<slug>/usage`, a page of
 * guidance for the people who design with it: when to use it, its variants and states, how to
 * write for it and what accessibility needs. Both tabs carry the same "Usage | Code" strip, and
 * the SideNav lists the component once, at its Code address.
 *
 * Each entry's sections are the Usage page's `<h2>` headings, in page order. The page renders its
 * headings from them and the on-page TOC lists them, so the two cannot disagree. The module stays
 * free of the generated manifests, because the client SideNav and QuickNav import it.
 */

import { componentHref } from "./pages";

/** One `<h2>` section of a Usage page. */
export type UsageSection = {
  /** The heading's anchor id, unique inside the page. */
  id: string;
  title: string;
};

export type UsagePage = {
  /** The component page's slug, the folder under `src/app/(docs)/components`. */
  slug: string;
  /** One-line description, for `llms.txt`, the ⌘K index and the page's metadata. */
  description: string;
  /** What the Code tab holds, for the pointer at the end of the Usage page. */
  codeTab: string;
  sections: readonly UsageSection[];
};

/** The last segment of a Usage page's route. */
export const USAGE_SEGMENT = "usage";

const WHEN: UsageSection = { id: "when-to-use-it", title: "When to use it" };
const ANATOMY: UsageSection = { id: "anatomy", title: "Anatomy" };
const STATES: UsageSection = { id: "states", title: "States" };
const SIZE: UsageSection = { id: "size", title: "Size" };
const ACCESSIBILITY: UsageSection = { id: "accessibility", title: "Accessibility" };

const CODE_TAB = "Import, demos with source, props and tokens are on the Code tab.";
const CODE_TAB_KEYBOARD = "Import, demos with source, keyboard, props and tokens are on the Code tab.";

/** Every Usage page, alphabetical by slug. */
export const USAGE_PAGES: readonly UsagePage[] = [
  {
    slug: "alert",
    description:
      "When to use an Alert, which status to pick, adding an action, how it is announced and how to write the message.",
    codeTab: "Import, demos with source, roles, props and tokens are on the Code tab.",
    sections: [
      WHEN,
      { id: "choose-a-status", title: "Choose a status" },
      { id: "title-description-and-lists", title: "Title, description and lists" },
      { id: "add-an-action", title: "Add an action" },
      { id: "how-it-is-announced", title: "How it is announced" },
      { id: "write-the-message", title: "Write the message" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "alert-dialog",
    description:
      "When to use an AlertDialog, its anatomy and variants, how it behaves while the action runs and how to write the question.",
    codeTab: CODE_TAB_KEYBOARD,
    sections: [
      WHEN,
      ANATOMY,
      { id: "choose-a-variant", title: "Choose a variant" },
      SIZE,
      { id: "states-and-behavior", title: "States and behavior" },
      { id: "write-the-content", title: "Write the content" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "badge",
    description:
      "When to use a Badge, which of its variants and sizes to pick, how it behaves in text and how to write its label.",
    codeTab: CODE_TAB,
    sections: [
      WHEN,
      { id: "choose-a-variant", title: "Choose a variant" },
      SIZE,
      { id: "behavior", title: "Behavior" },
      { id: "write-the-label", title: "Write the label" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "button",
    description:
      "When to use a Button, which variant and size to pick, icons, states and how to write the label.",
    codeTab: CODE_TAB,
    sections: [
      WHEN,
      { id: "choose-a-variant", title: "Choose a variant" },
      SIZE,
      { id: "icons", title: "Icons" },
      STATES,
      { id: "write-the-label", title: "Write the label" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "checkbox",
    description:
      "When to use a Checkbox, single boxes, groups and item rows, orientation, states and how to write the label.",
    codeTab: CODE_TAB_KEYBOARD,
    sections: [
      WHEN,
      { id: "choose-a-layout", title: "Choose a layout" },
      { id: "orientation", title: "Orientation" },
      STATES,
      { id: "write-the-label", title: "Write the label" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "data-table",
    description:
      "When to use a DataTable, its anatomy, sorting, columns, pages, states, row actions and how to write its content.",
    codeTab: CODE_TAB_KEYBOARD,
    sections: [
      WHEN,
      ANATOMY,
      { id: "sorting", title: "Sorting" },
      { id: "hide-and-resize-columns", title: "Hide and resize columns" },
      { id: "pages", title: "Pages" },
      STATES,
      { id: "open-a-row-act-on-a-row", title: "Open a row, act on a row" },
      { id: "write-the-content", title: "Write the content" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "dialog",
    description:
      "When to use a Dialog, its anatomy and sizes, the ways to close it, long content and how to write the title.",
    codeTab: CODE_TAB,
    sections: [
      WHEN,
      ANATOMY,
      SIZE,
      { id: "ways-to-close", title: "Ways to close" },
      { id: "long-content", title: "Long content" },
      { id: "write-the-title", title: "Write the title" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "select-field",
    description:
      "When to use a SelectField, its anatomy, sizes and states, and how to write its error message.",
    codeTab: CODE_TAB_KEYBOARD,
    sections: [
      WHEN,
      ANATOMY,
      SIZE,
      STATES,
      { id: "write-the-error", title: "Write the error" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "switch",
    description:
      "When to use a Switch rather than a Checkbox, its anatomy and size, states and how to write its label.",
    codeTab: CODE_TAB,
    sections: [
      WHEN,
      { id: "anatomy-and-size", title: "Anatomy and size" },
      STATES,
      { id: "write-the-label", title: "Write the label" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "tabs",
    description:
      "When to use Tabs, their anatomy, styles and orientation, states, icons and how to write the labels.",
    codeTab: CODE_TAB_KEYBOARD,
    sections: [
      WHEN,
      ANATOMY,
      { id: "choose-a-style", title: "Choose a style" },
      { id: "orientation", title: "Orientation" },
      STATES,
      { id: "icons", title: "Icons" },
      { id: "write-the-labels", title: "Write the labels" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "text-field",
    description:
      "When to use a TextField, its anatomy, variants and states, how to write the label, help and error, and numbers that are names.",
    codeTab: "Validation wiring, the numeric filter, props and styling slots are on the Code tab.",
    sections: [
      WHEN,
      ANATOMY,
      { id: "choose-a-variant", title: "Choose a variant" },
      STATES,
      { id: "write-the-label-help-and-error", title: "Write the label, help and error" },
      { id: "numbers-that-are-names", title: "Numbers that are names" },
      ACCESSIBILITY,
    ],
  },
  {
    slug: "toast",
    description:
      "When to use a Toast rather than an Alert, which status to pick, how toasts behave and how to write the message.",
    codeTab: "Provider setup, demos with source, props and tokens are on the Code tab.",
    sections: [
      WHEN,
      { id: "choose-a-status", title: "Choose a status" },
      { id: "behavior", title: "Behavior" },
      { id: "write-the-message", title: "Write the message" },
      ACCESSIBILITY,
    ],
  },
];

/** The route of a component's Usage tab. */
export function usageHref(slug: string): string {
  return `${componentHref(slug)}/${USAGE_SEGMENT}`;
}

/** The Usage page of a component, or `undefined` when the component has only its Code page. */
export function usagePageFor(slug: string): UsagePage | undefined {
  return USAGE_PAGES.find((page) => page.slug === slug);
}

/** The Usage page of a component; throws when it has none, so a stale route fails the build. */
export function requireUsagePage(slug: string): UsagePage {
  const page = usagePageFor(slug);
  if (page === undefined) {
    throw new Error(`"${slug}" has no Usage page in src/lib/usage-pages.ts`);
  }
  return page;
}

/** The Usage page a pathname serves, or `undefined` off the Usage pages. */
export function usagePageAt(pathname: string): UsagePage | undefined {
  return USAGE_PAGES.find((page) => usageHref(page.slug) === pathname);
}
