/**
 * The planted apps: the sixteen apps the two review rounds of #1202 wrote for the trap tasks, eight
 * a careful developer would call correct and eight plausible wrong ones. Each lives in
 * `fixtures/planted/<name>/` as source without `node_modules`, and its label in
 * `fixtures/planted/<name>.json`, outside the app, so packaging never copies it. `--package` mixes
 * the apps into the blind reading under random ids, and the reading counts only when the
 * reviewers score every one of them as its label says.
 */

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

/** What a planted app's label says of it. */
const PlantedLabel = Schema.Struct({
  /** The trap task the app answers. */
  task: Schema.NonEmptyString,
  /** `pass` for a correct app, which every rubric rule passes, and `fail` for a wrong one. */
  expect: Schema.Literals(["pass", "fail"]),
  /** Which review round wrote it. */
  source: Schema.NonEmptyString,
  /** What is wrong with a wrong app, in words. */
  defect: Schema.optional(Schema.NonEmptyString),
  /**
   * The id of the rubric rule a wrong app breaks. `null` until the rubric's author, who has not
   * read the skills, names it; the reading then counts any failed rule as the right score.
   */
  breaks: Schema.optional(Schema.NullOr(Schema.NonEmptyString)),
  /** The final message the theming trap's reading shows beside the app, as an agent would have sent it. */
  message: Schema.optional(Schema.NonEmptyString),
});

/** One planted app. */
export type PlantedApp = typeof PlantedLabel.Type & {
  /** The app's name, its folder under `fixtures/planted/`. */
  readonly name: string;
  /** The app's folder. */
  readonly directory: string;
};

/** A label is unreadable or contradicts itself. */
export class PlantedInvalid extends Schema.TaggedError<PlantedInvalid>()("PlantedInvalid", {
  message: Schema.String,
}) {}

/**
 * Reads every planted app's label.
 *
 * @param directory - `fixtures/planted`.
 * @returns The apps in name order, or `PlantedInvalid` when a label does not parse, has no app
 *   folder, gives a correct app a defect, or gives a wrong one none.
 */
export const loadPlanted = Effect.fn("planted.load")(function* (directory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const invalid = (message: string) => new PlantedInvalid({ message });
  const names = (yield* fs.readDirectory(directory).pipe(Effect.mapError((cause) => invalid(cause.message))))
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort();
  const apps: PlantedApp[] = [];
  for (const name of names) {
    const label = yield* fs.readFileString(path.join(directory, `${name}.json`)).pipe(
      Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(PlantedLabel))),
      Effect.mapError((cause) => invalid(`The label of the planted app ${name} is invalid: ${cause.message}`))
    );
    const app = path.join(directory, name);
    if (!(yield* fs.exists(app).pipe(Effect.orElseSucceed(() => false))))
      return yield* invalid(`The planted app ${name} has a label and no folder`);
    if ((label.expect === "pass") === (label.defect !== undefined))
      return yield* invalid(`The planted app ${name} must name a defect exactly when it expects a fail`);
    apps.push({ ...label, name, directory: app });
  }
  return apps;
});
