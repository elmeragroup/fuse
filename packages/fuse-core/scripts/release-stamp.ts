/**
 * The release identity each renderer's build writes into its published manifest. The release
 * engine reads it back from the packed `package.json` and refuses an archive whose name, version,
 * commit or channel differs from the release it records.
 */

/**
 * The release a build stamps. The engine's branded `ReleaseIntent` satisfies it; the stamping path
 * only serializes these fields, so it depends on the shape, not on the engine's identity types.
 */
export type ReleaseStamp = {
  /** The version the release publishes. */
  readonly version: string;
  /** The commit the release builds. */
  readonly commit: string;
  /** The npm channel it publishes to. */
  readonly channel: "canary" | "stable";
};

/** The release identity the packed `elmeraRelease` field holds. */
export type ReleaseSource = {
  /** The commit the release builds. */
  readonly commit: string;
  /** The npm channel it publishes to. */
  readonly channel: "canary" | "stable";
};

/** A published manifest's version, with the release identity when the build is a release. */
export type StampedFields =
  | { readonly version: string }
  | { readonly version: string; readonly elmeraRelease: ReleaseSource };

/**
 * The version and release identity a published manifest carries. An unstamped build keeps the
 * workspace version and writes no identity, so the engine's check never passes a local pack.
 *
 * @param workspaceVersion - The workspace manifest's version.
 * @param release - The release being built, or nothing for a local build.
 * @returns The fields to spread into the published manifest.
 */
export function stampedFields(workspaceVersion: string, release?: ReleaseStamp): StampedFields {
  if (release === undefined) return { version: workspaceVersion };
  return { version: release.version, elmeraRelease: { commit: release.commit, channel: release.channel } };
}
