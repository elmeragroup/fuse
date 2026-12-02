import { BOOTSTRAP_MANIFEST_KEY, INJECTED_BOOTSTRAP_SOURCE_KEY, inlineScripts } from "../../docs/test/html";

// The tag readers and document constants are the docs suite's; the forced-dark manifest and the
// readers of the built forced-dark document are this app's.
export {
  DOCUMENT_BRAND,
  EXPECTED_BOOTSTRAP_MANIFEST,
  INJECTED_BOOTSTRAP_SOURCE_KEY,
  readDocumentBrand,
  readDocumentDensity,
} from "../../docs/test/html";

export const EXPECTED_FORCED_DARK_MANIFEST = {
  storageKey: "elmera-color-scheme",
  defaultColorScheme: "system",
  enableSystem: true,
  forcedColorScheme: "dark",
} as const;

function isHostBootstrapSource(source: string): boolean {
  return (
    source.includes(BOOTSTRAP_MANIFEST_KEY) &&
    source.includes("document.documentElement.setAttribute") &&
    !source.includes(INJECTED_BOOTSTRAP_SOURCE_KEY)
  );
}

/** The host-placed bootstrap scripts of a built document, in source order. */
export function bootstrapScripts(html: string): Array<{ start: number; attrs: string; source: string }> {
  return inlineScripts(html).filter((script) => isHostBootstrapSource(script.source));
}

/** The offset of the first module script tag of a built document, or -1. */
export function moduleScriptIndex(html: string): number {
  const match = /<script\b[^>]*\btype=(["'])module\1[^>]*>/i.exec(html);
  return match?.index ?? -1;
}

/** Whether a script tag's attributes make it a classic inline script, which runs while parsing. */
export function isClassicScript(attrs: string): boolean {
  if (/\ssrc\s*=/i.test(attrs)) {
    return false;
  }
  const type = /\stype=(["'])([^"']*)\1/i.exec(attrs)?.[2];
  return type === undefined || type === "" || type === "text/javascript" || type === "application/javascript";
}
