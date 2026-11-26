import type { ReactElement } from "react";

import Link from "next/link";

import { DocsPage, pageMetadata } from "../../../components/docs-page";
import { staticPagesIn } from "../../../lib/pages";

const HREF = "/patterns";

export const metadata = pageMetadata(HREF);

/** The pattern pages, from the manifest the SideNav reads, so the list cannot drift from the nav. */
const PATTERNS = staticPagesIn("patterns").filter((page) => page.href !== HREF);

export default function PatternsPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <p>
        A component page documents one part. Each pattern below starts from a problem and shows the parts that
        solve it, live.
      </p>

      <h2 id="patterns">Patterns</h2>
      <ul>
        {PATTERNS.map((page) => (
          <li key={page.href}>
            <Link href={page.href}>{page.label}</Link> — {page.description}
          </li>
        ))}
      </ul>

      <h2 id="page-anatomy">What every pattern page covers</h2>
      <ol>
        <li>
          <strong>When to use</strong> — the problem it solves, and what to use instead.
        </li>
        <li>
          <strong>Anatomy</strong> — a live demo built from Fuse components, with each part named.
        </li>
        <li>
          <strong>Behaviour</strong> — what happens at each step, and whether Fuse or your app owns it.
        </li>
        <li>
          <strong>Do and don&apos;t</strong> — paired guidance.
        </li>
        <li>
          <strong>Accessibility</strong> — what Fuse handles, and what your app must still do.
        </li>
        <li>
          <strong>Components used</strong> — links to each component&apos;s page and API reference.
        </li>
      </ol>

      <h2 id="suggest">Suggest a pattern</h2>
      <p>
        Patterns are written from product work. Open an issue with a screenshot, the components the screen
        uses and the problem it solves.
      </p>
    </DocsPage>
  );
}
