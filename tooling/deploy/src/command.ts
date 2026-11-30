/**
 * The MCP server stack's command line: `plan` or `deploy` one stage.
 *
 * `plan` reads Azure and prints what a deploy would change, and writes nothing. `deploy` prints the
 * same plan, applies it, and prints the app as read back from Azure. Both append the same report to
 * `$GITHUB_STEP_SUMMARY` when the variable is set. Any failure ends the command with one error
 * annotation and a failed exit, and a plan printed before the failure stays printed.
 *
 * A failure prints safe fields by default: the resource, the HTTP status, ARM's error code and a
 * revision's name and states. ARM's own message text can quote request values, so it is shown only
 * with `--arm-messages`, after the token is blanked out of it and it is cut short. Nothing logs a
 * request header, and as a second guard every line the command writes, to standard output, standard
 * error, an annotation or the job summary, has the token's value replaced, in its Markdown-escaped
 * form as well.
 */

import * as Cause from "effect/Cause";
import * as Config from "effect/Config";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { ArmClient } from "@elmeragroup/infra/azure/arm-client";
import { layerFromEnv } from "@elmeragroup/infra/azure/credentials";
import { lookupManagedEnvironment } from "@elmeragroup/infra/azure/managed-environment";
import { deploy, plan } from "@elmeragroup/infra/core/converge";
import type { ResourcePlan } from "@elmeragroup/infra/core/converge";
import { escapeMarkdown, formatDeployed, formatPlan, toMarkdown } from "@elmeragroup/infra/core/report";
import type { Outcome, Report } from "@elmeragroup/infra/core/report";
import type { ForeignPolicy } from "@elmeragroup/infra/core/resource";

import { readInputs } from "./inputs.ts";
import { MCP_SERVER_STAGES, mcpServer, STACK, stageOf } from "./mcp-server-stack.ts";
import type { McpServerStage } from "./mcp-server-stack.ts";

/** What to do, and where. */
type Command = {
  readonly action: "plan" | "deploy";
  readonly stage: McpServerStage;
  readonly foreign: ForeignPolicy;
  /** Whether a failure shows ARM's own message text, scrubbed and bounded, beside its safe fields. */
  readonly armMessages: "show" | "hide";
};

/** The command failed. It has already printed why. */
class CommandFailed extends Schema.TaggedError<CommandFailed>()("CommandFailed", {
  message: Schema.String,
}) {}

const USAGE = `Usage: mcp-server.ts <plan|deploy> --stage <${MCP_SERVER_STAGES.join("|")}> [--adopt] [--arm-messages]`;

/** The most characters of ARM's message text a failure shows. */
const MAX_ARM_MESSAGE = 300;

function isStage(value: string): value is McpServerStage {
  return MCP_SERVER_STAGES.some((stage) => stage === value);
}

/**
 * Parses the command line.
 *
 * @param args - The arguments after the script's path.
 * @returns The command, or the reason the arguments are not one, with the usage.
 */
function parseArgs(args: ReadonlyArray<string>): Result.Result<Command, string> {
  const [action, ...flags] = args;
  if (action !== "plan" && action !== "deploy") return Result.fail(USAGE);
  let stage: McpServerStage | undefined;
  let foreign: ForeignPolicy = "refuse";
  let armMessages: Command["armMessages"] = "hide";
  for (let index = 0; index < flags.length; index += 1) {
    const flag = flags[index];
    if (flag === "--adopt" && action === "deploy") {
      foreign = "adopt";
    } else if (flag === "--arm-messages") {
      armMessages = "show";
    } else if (flag === "--stage") {
      index += 1;
      const value = flags[index] ?? "";
      if (!isStage(value)) return Result.fail(`Unknown stage ${JSON.stringify(value)}. ${USAGE}`);
      stage = value;
    } else {
      return Result.fail(`Unknown argument ${JSON.stringify(flag)}. ${USAGE}`);
    }
  }
  if (stage === undefined) return Result.fail(`No stage given. ${USAGE}`);
  return Result.succeed({ action, stage, foreign, armMessages });
}

/** Where the command writes, with the token's value replaced in every line. */
type Printer = {
  readonly scrub: (text: string) => string;
  readonly log: (text: string) => Effect.Effect<void>;
  /** Writes an error annotation, escaped as the runner expects, so the message is one line. */
  readonly annotateError: (message: string) => Effect.Effect<void>;
};

/** The printer for a run, which reads the token only to blank it out of what it writes. */
const makePrinter = Effect.gen(function* () {
  const token = yield* Config.option(Config.Redacted("AZURE_BEARER_TOKEN")).pipe(
    Effect.orElseSucceed(() => Option.none())
  );
  const secret = Option.match(token, { onNone: () => "", onSome: Redacted.value });
  // The token is also blanked in its Markdown-escaped form, which the job summary would carry.
  const forms = secret === "" ? [] : [...new Set([secret, escapeMarkdown(secret)])];
  const scrub = (text: string) =>
    forms.reduce((scrubbed, form) => scrubbed.replaceAll(form, "[token]"), text);
  return {
    scrub,
    log: (text) => Console.log(scrub(text)),
    annotateError: (message) => {
      const data = scrub(message).replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
      return Console.error(`::error::${data}`);
    },
  } satisfies Printer;
});

/**
 * A failure as one line: its safe message, and with `--arm-messages` ARM's own text, scrubbed of the
 * token first, then cut to `MAX_ARM_MESSAGE` characters. The report escapes it for Markdown last.
 */
function failureText(printer: Printer, command: Command, error: { readonly message: string }): string {
  if (command.armMessages === "hide" || !("armMessage" in error) || !Predicate.isString(error.armMessage)) {
    return error.message;
  }
  const text = printer.scrub(error.armMessage).replaceAll(/\s+/gu, " ").trim();
  if (text === "") return error.message;
  const bounded = text.length > MAX_ARM_MESSAGE ? `${text.slice(0, MAX_ARM_MESSAGE)}...` : text;
  return `${error.message} ARM said: ${bounded}`;
}

/** Prints each log message as a plain line, scrubbed, through the Console the program runs with. */
function plainLogger(printer: Printer) {
  return Logger.layer([
    Logger.withConsoleLog(
      Logger.make(({ message }) =>
        printer.scrub((Array.isArray(message) ? message : [message]).filter(Predicate.isString).join(" "))
      )
    ),
  ]);
}

/** Appends the report to the job summary, when the job has one. */
const appendSummary = Effect.fnUntraced(function* (printer: Printer, report: Report) {
  const path = yield* Config.option(Config.String("GITHUB_STEP_SUMMARY"));
  if (Option.isNone(path) || path.value === "") return;
  const fs = yield* FileSystem.FileSystem;
  yield* fs
    .writeFileString(path.value, printer.scrub(toMarkdown(report)), { flag: "a" })
    .pipe(
      Effect.catch(() => Console.error("::warning::The report could not be appended to the job summary."))
    );
});

/** Plans, prints the plan, and deploys when asked. Records the plan in `planned` once it exists. */
const steps = Effect.fnUntraced(function* (
  printer: Printer,
  command: Command,
  planned: Ref.Ref<Option.Option<ResourcePlan>>
) {
  const inputs = yield* readInputs;
  const environment = yield* lookupManagedEnvironment(inputs.environment);
  const resource = mcpServer(command.stage, inputs, environment);
  const resourcePlan = yield* plan(resource);
  yield* Ref.set(planned, Option.some(resourcePlan));
  yield* printer.log(formatPlan(resourcePlan));
  if (command.action === "plan") return { _tag: "Planned" } satisfies Outcome;
  const deployed = yield* deploy(resource, resourcePlan, command.foreign).pipe(
    Effect.catchTag("ForeignResource", (error) =>
      Effect.fail(new CommandFailed({ message: `${error.message} Run deploy with --adopt to take it over.` }))
    )
  );
  yield* printer.log(formatDeployed(deployed));
  return { _tag: "Deployed", deployed } satisfies Outcome;
});

/**
 * Runs the command line. It parses the arguments, plans or deploys, prints the report and appends
 * it to the job summary.
 *
 * @param args - The arguments after the script's path.
 * @returns Nothing; fails with `CommandFailed` after printing one error annotation.
 */
export const run = Effect.fn("DeployCli.run")(function* (args: ReadonlyArray<string>) {
  const printer = yield* makePrinter;
  yield* runWith(printer, args).pipe(
    Effect.provide(plainLogger(printer)),
    // A typed failure has printed its annotation already. A defect has printed nothing.
    Effect.tapCause((cause) =>
      Cause.hasDies(cause)
        ? printer.annotateError(`The deploy failed unexpectedly. ${Cause.pretty(cause)}`)
        : Effect.void
    )
  );
});

const runWith = Effect.fnUntraced(function* (printer: Printer, args: ReadonlyArray<string>) {
  const parsed = parseArgs(args);
  if (Result.isFailure(parsed)) {
    yield* printer.annotateError(parsed.failure);
    return yield* new CommandFailed({ message: parsed.failure });
  }
  const command = parsed.success;
  const planned = yield* Ref.make(Option.none<ResourcePlan>());
  const outcome: Outcome = yield* steps(printer, command, planned).pipe(
    Effect.provide(ArmClient.layer.pipe(Layer.provideMerge(layerFromEnv))),
    Effect.catch((error) =>
      Effect.succeed<Outcome>({ _tag: "Failed", message: failureText(printer, command, error) })
    )
  );
  yield* appendSummary(printer, {
    stack: STACK,
    stage: stageOf(command.stage),
    command: command.action,
    plan: yield* Ref.get(planned),
    outcome,
  });
  if (outcome._tag === "Failed") {
    yield* printer.annotateError(outcome.message);
    return yield* new CommandFailed({ message: outcome.message });
  }
});
