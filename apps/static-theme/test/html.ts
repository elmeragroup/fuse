import { BOOTSTRAP_MANIFEST_KEY, INJECTED_BOOTSTRAP_SOURCE_KEY, inlineScripts } from "../../docs/test/html";

// The tag readers, document constants and canvas classifier are the docs suite's; only the
// manifest types and the host-bootstrap predicate differ per app.
export {
  DOCUMENT_BRAND,
  EXPECTED_BOOTSTRAP_MANIFEST,
  INJECTED_BOOTSTRAP_SOURCE_KEY,
  canvasScheme,
  readDocumentBrand,
  readDocumentDensity,
} from "../../docs/test/html";

export const EXPECTED_FORCED_DARK_MANIFEST = {
  storageKey: "elmera-color-scheme",
  defaultColorScheme: "system",
  enableSystem: true,
  forcedColorScheme: "dark",
} as const;

export type ColorSchemeBootstrapManifest = {
  storageKey: string;
  defaultColorScheme: string;
  enableSystem: boolean;
  forcedColorScheme: string | undefined;
};

export function isHostBootstrapSource(source: string): boolean {
  return (
    source.includes(BOOTSTRAP_MANIFEST_KEY) &&
    source.includes("document.documentElement.setAttribute") &&
    !source.includes(INJECTED_BOOTSTRAP_SOURCE_KEY)
  );
}

export function bootstrapScripts(html: string): Array<{ start: number; attrs: string; source: string }> {
  return inlineScripts(html).filter((script) => isHostBootstrapSource(script.source));
}

export function moduleScriptIndex(html: string): number {
  const match = /<script\b[^>]*\btype=(["'])module\1[^>]*>/i.exec(html);
  return match?.index ?? -1;
}

export function isClassicScript(attrs: string): boolean {
  if (/\ssrc\s*=/i.test(attrs)) {
    return false;
  }
  const type = /\stype=(["'])([^"']*)\1/i.exec(attrs)?.[2];
  if (type === undefined || type === "" || type === "text/javascript" || type === "application/javascript") {
    return true;
  }
  return false;
}
