import type { ReactElement } from "react";

import Link from "next/link";

import { DocsPage, pageMetadata } from "../../../components/docs-page";
import { DocsTable } from "../../../components/docs-table";

const HREF = "/design-resources";

/** The id of the `resources` heading, which names the table under it. */
const RESOURCES_ID = "resources";
/** The id of the `preview-a-theme` heading, which names the table under it. */
const PREVIEW_A_THEME_ID = "preview-a-theme";
/** The id of the `whats-in-the-library` heading, which names the table under it. */
const WHATS_IN_THE_LIBRARY_ID = "whats-in-the-library";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function DesignResourcesPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <p>
        Everything a designer works with in Fuse comes from the same source as the code. The repository is the
        master: tokens, themes and component recipes live there, and the Figma side is generated from them.
      </p>

      <h2 id={RESOURCES_ID}>Resources</h2>
      <DocsTable.Wrap aria-labelledby={RESOURCES_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Resource</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What it gives you</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Figma library variables</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The Fuse tokens, theme axes, primitives and density metrics as Figma variables, written into
                the library file by the token sync.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Figma components plugin</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A proof of concept that draws component sets, such as Button, Badge, Checkbox and Dialog, from
                their recipes, bound to the same variables, plus an icon library from Fuse&apos;s icons.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <a href="/api/themes/figma">
                  <code>/api/themes/figma</code>
                </a>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                One DTCG token file per theme, 24 in all, for Figma&apos;s native variable import. Light
                scheme only.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/studio">Theme studio</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Live Fuse components in every theme, scheme and density, to compare brands before you draw.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                <Link href="/handbook/icons">Icons</Link> and <Link href="/handbook/fonts">fonts</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The icon roster with its sizing rules, and which fonts each brand loads.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id={PREVIEW_A_THEME_ID}>Preview a theme in Figma</h2>
      <p>
        Each theme axis is its own variable collection, so you preview a theme by picking one mode per
        collection in a frame&apos;s Appearance panel, the same choices the docs theme picker offers. A child
        frame inherits the modes and can change one axis while keeping the others.
      </p>
      <DocsTable.Wrap aria-labelledby={PREVIEW_A_THEME_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Collection</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Pick</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Fuse tokens</DocsTable.BodyCell>
              <DocsTable.BodyCell>Light or Dark</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse identity</DocsTable.BodyCell>
              <DocsTable.BodyCell>Neutral or Branded</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse segment</DocsTable.BodyCell>
              <DocsTable.BodyCell>Private or Company</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse brand</DocsTable.BodyCell>
              <DocsTable.BodyCell>The brand, such as Fjordkraft</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse density</DocsTable.BodyCell>
              <DocsTable.BodyCell>Dense or Comfortable</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
      <ul>
        <li>
          A frame that sets no mode gets each collection&apos;s first one: neutral Fjordkraft private, light,
          at dense density.
        </li>
        <li>
          Density does not follow the identity. Pin Comfortable yourself on a frame for a branded promo page.
        </li>
        <li>
          Telinet is private only and Fjordkraft Företag company only. Figma cannot disable a mode, so under
          the other segment they show their only segment&apos;s values.
        </li>
      </ul>

      <h2 id={WHATS_IN_THE_LIBRARY_ID}>What&apos;s in the library</h2>
      <DocsTable.Wrap aria-labelledby={WHATS_IN_THE_LIBRARY_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Collection</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Holds</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Bind to it?</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Fuse tokens</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                One variable per role token, such as <code>primary</code> and <code>radius</code>, per radius
                rung and per role tint.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Yes</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse density</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                One variable per density metric, such as <code>control-h-md</code> and{" "}
                <code>surface-pad-lg</code>.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Yes</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse primitives</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The neutral ramp and the brand accents, the same in every theme.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>The brand accents, for brand marks</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Fuse identity, Fuse segment, Fuse brand</DocsTable.BodyCell>
              <DocsTable.BodyCell>The per-theme values behind Fuse tokens.</DocsTable.BodyCell>
              <DocsTable.BodyCell>No: set their modes, they are hidden from pickers</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
      <p>
        The values match the <Link href="/handbook/tokens">tokens</Link> the code reads, and the{" "}
        <Link href="/handbook/theme-matrix">theme matrix</Link> shows all twenty-four themes side by side.
      </p>

      <h2 id="how-changes-reach-figma">How changes reach Figma</h2>
      <ol>
        <li>A token changes in code, through a reviewed pull request.</li>
        <li>
          The library owner runs <code>figma:sync</code>, which updates the variables in the library file.
        </li>
        <li>Someone publishes the library by hand. Figma&apos;s API cannot publish.</li>
        <li>Your files accept the library update.</li>
      </ol>
      <ul>
        <li>
          The sync writes into Figma and never reads back. A value edited inside a Fuse collection is reset by
          the next sync.
        </li>
        <li>
          Bindings survive a sync, because variables are updated in place. Renaming a token in code is a
          delete and a create, so layers bound to the old name need binding again.
        </li>
        <li>Your own collections are never touched.</li>
      </ul>

      <h2 id={DO_AND_DONT_ID}>Do and don&apos;t</h2>
      <DocsTable.Wrap aria-labelledby={DO_AND_DONT_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Do</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Don&apos;t</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>
                Bind fills to a role in Fuse tokens, such as <code>primary</code>, so the frame follows every
                theme.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Paste a brand hex. It looks right in one theme and wrong in the other twenty-three.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Ask for a token change in the repository, and let the sync bring it to Figma.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Edit a value inside a Fuse collection. The next sync resets it.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
    </DocsPage>
  );
}
