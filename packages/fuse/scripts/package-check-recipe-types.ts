/**
 * The recipe type cases in `test/packed-consumer/recipe-types/` against the packed `.d.ts`. Each
 * runs in two fresh npm consumers of the tarball: one installs the tailwind-variants Fuse depends
 * on, and one installs tailwind-variants 3 itself, so npm nests Fuse's copy under the package.
 * Both run `tsc --noEmit` with and without `exactOptionalPropertyTypes`, checking the packed
 * declarations too, so a declaration that names a missing export fails. Before compiling, the
 * check reads every packed `.d.ts` and fails on a tailwind-variants specifier other than a
 * public entry, such as a hashed `dist/` chunk that a later release of the range would rename.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { catalogVersion, readWorkspaceCatalog } from "@elmeragroup/fuse-core/scripts/published-dependencies";
import { settleAll } from "@elmeragroup/fuse-core/scripts/run-command";
import { findTarball } from "@elmeragroup/fuse-core/scripts/tarball";

import { releaseAgeCutoff, withPackedConsumer } from "./packed-consumer";
import { compileTypeCases } from "./packed-type-cases";
import type { TypeCase } from "./packed-type-cases";
import { packageRootFromScript } from "./paths";
import { fail } from "./tarball";

/** The last tailwind-variants 3 release, which a consumer that has not moved to 4 installs. */
const TAILWIND_VARIANTS_3 = "3.3.1";

/** The tailwind-variants entries a packed declaration may name. */
const PUBLIC_ENTRIES: ReadonlySet<string> = new Set([
  "tailwind-variants",
  "tailwind-variants/lite",
  "tailwind-variants/config",
]);

const SPECIFIER = /["'](tailwind-variants(?:\/[^"']*)?)["']/g;

const packageRoot = packageRootFromScript(import.meta.url);
const casesDirectory = join(packageRoot, "test/packed-consumer/recipe-types");

function declarationFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".d.ts") && !name.split("/").includes("node_modules"))
    .map((name) => join(directory, name));
}

/** Every tailwind-variants specifier in the packed declarations that is not a public entry. */
function unstableSpecifiers(consumer: string): string[] {
  const packed = join(consumer, "node_modules/@elmeragroup/fuse");
  return declarationFiles(packed).flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(SPECIFIER)]
      .map((match) => match[1] ?? "")
      .filter((specifier) => !PUBLIC_ENTRIES.has(specifier))
      .map((specifier) => `${file.slice(packed.length + 1)}: ${specifier}`)
  );
}

/** The major version of the tailwind-variants a consumer's own code resolves. */
function consumerMajor(consumer: string): string {
  const manifest = join(consumer, "node_modules/tailwind-variants/package.json");
  // SAFETY: the installed package's own manifest. Only `version` is read, and the caller compares
  // its major with the one the consumer asked for, so a reshaped manifest fails by name.
  const { version } = JSON.parse(readFileSync(manifest, "utf8")) as { readonly version?: string };
  return version?.split(".")[0] ?? "none";
}

const catalog = readWorkspaceCatalog();
const files: TypeCase[] = readdirSync(casesDirectory)
  .filter((name) => name.endsWith(".test-d.tsx"))
  .map((name) => [join(casesDirectory, name), name]);
if (files.length === 0) {
  fail("No recipe type cases to run against the tarball");
}
const tarball = findTarball(packageRoot);
const cutoff = releaseAgeCutoff(new Date());
// Both consumers run to the end, so a failure names every tailwind-variants major it breaks.
try {
  // Inside the try, so a missing catalog entry fails with its one-line message.
  const typescript = catalogVersion(catalog, "typescript");
  const consumers = [
    ["Fuse's", catalogVersion(catalog, "tailwind-variants")],
    ["its own", TAILWIND_VARIANTS_3],
  ] as const;
  const runs = await settleAll(
    consumers.map(([owner, version]) =>
      withPackedConsumer(
        {
          tarball,
          prefix: "elmera-packed-recipe-types-",
          label: `recipe types with ${owner} tailwind-variants ${version}`,
          dependencies: {
            typescript,
            react: catalogVersion(catalog, "react"),
            "react-dom": catalogVersion(catalog, "react-dom"),
            "@types/react": catalogVersion(catalog, "@types/react"),
            "tailwind-variants": version,
          },
          cutoff,
        },
        async (consumer) => {
          const major = consumerMajor(consumer);
          if (major !== version.split(".")[0]) {
            throw new Error(`the consumer resolves tailwind-variants ${major}, not ${version}`);
          }
          const unstable = unstableSpecifiers(consumer);
          if (unstable.length > 0) {
            throw new Error(
              `packed declarations name a non-public tailwind-variants path:\n${unstable.join("\n")}`
            );
          }
          await compileTypeCases(consumer, {
            cases: files,
            compilers: [{ folder: "typescript", label: `TypeScript ${typescript}` }],
            libCheck: "check",
          });
          return `tailwind-variants ${version}`;
        }
      )
    )
  );
  console.log(`Packed recipe types pass ${String(files.length)} files with ${runs.join(" and ")}`);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
