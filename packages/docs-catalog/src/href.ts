/**
 * How an href names a page of the docs site. The docs generation pass checks each catalog link
 * with it, and the MCP server's `read_doc` resolves each href it is given with it, so a link that
 * generation accepts is one `read_doc` opens.
 */

/**
 * The public origin of the docs site. A link copied from a browser names it, so generation checks
 * a link on it as it checks a site-relative one.
 */
export const PUBLIC_DOCS_ORIGIN = "https://fuse.elmeragroup.no";

/** Why an href names no path of the docs site. */
export type SiteHrefInvalid = "malformed" | "unsupported-scheme" | "other-origin";

/** The path and fragment an href names on the docs site, or why it names none. */
export type SiteHref =
  | {
      readonly _tag: "Path";
      /** The site path, with no trailing slash and no `.md` suffix, such as `/components/button`. */
      readonly path: string;
      /** Whether the href named the path's markdown endpoint, with the `.md` suffix. */
      readonly markdown: boolean;
      /** The decoded fragment without its `#`, empty when the href has none. */
      readonly fragment: string;
    }
  | { readonly _tag: "Invalid"; readonly reason: SiteHrefInvalid };

/**
 * The path and fragment an href names on the docs site. The query plays no part. A malformed
 * escape in the fragment stays as written.
 *
 * @param href - The href as written, relative or absolute. Surrounding whitespace is ignored.
 * @param base - The URL a relative href resolves against: the site's origin, or a page's URL on it.
 * @param origins - Every origin that serves the docs site. An absolute href on any of them names
 *   its path, and one on any other origin is `other-origin`.
 * @returns The path, or `malformed` for an href that does not parse, `unsupported-scheme` for one
 *   over another scheme than http or https, such as `mailto:` or `javascript:`, and
 *   `other-origin`.
 */
export function parseSiteHref(href: string, base: URL, origins: ReadonlySet<string>): SiteHref {
  const url = URL.parse(href.trim(), base);
  if (url === null) return { _tag: "Invalid", reason: "malformed" };
  // A blob: URL's origin is the origin of the URL inside it, so the scheme is checked first.
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { _tag: "Invalid", reason: "unsupported-scheme" };
  }
  if (!origins.has(url.origin)) return { _tag: "Invalid", reason: "other-origin" };
  let path = url.pathname;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const markdown = path.endsWith(".md");
  if (markdown) path = path.slice(0, -".md".length);
  return { _tag: "Path", path, markdown, fragment: decodedFragment(url.hash.slice(1)) };
}

function decodedFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}
