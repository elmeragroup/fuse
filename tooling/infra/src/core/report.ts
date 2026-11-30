/**
 * The report of a plan or a deploy: what was planned and what happened, as terminal text and as
 * GitHub job-summary markdown. Both render the same values. The report holds names, property
 * values and failure messages, never a credential.
 */

import * as Option from "effect/Option";

import type { Deployed, Plan, ResourcePlan } from "./converge.ts";
import type { Applied, Change, Stage, StackName } from "./resource.ts";

/** How a plan or deploy ended. */
export type Outcome =
  | { readonly _tag: "Planned" }
  | { readonly _tag: "Deployed"; readonly deployed: Deployed }
  | { readonly _tag: "Failed"; readonly message: string };

/** One run's report. */
export type Report = {
  readonly stack: StackName;
  readonly stage: Stage;
  readonly command: "plan" | "deploy";
  /** The plan, once the run got as far as reading the resource. */
  readonly plan: Option.Option<ResourcePlan>;
  readonly outcome: Outcome;
};

const APPLIED_TEXT = {
  Created: "created",
  Updated: "updated",
  Unchanged: "unchanged, nothing was written",
} as const satisfies Record<Applied, string>;

/** A plan's verdict in a few words. */
function verdict(plan: Plan): string {
  switch (plan._tag) {
    case "Create":
      return "create";
    case "Update":
      return `update, ${countChanges(plan.changes)}`;
    case "NoChange":
      return "no change";
    case "Foreign":
      return `foreign, not managed by this stack (${plan.reason})`;
  }
}

function countChanges(changes: ReadonlyArray<Change>): string {
  return changes.length === 1 ? "1 change" : `${String(changes.length)} changes`;
}

/** The changes a plan lists: an update's, or what adopting a foreign resource would change. */
function changesOf(plan: Plan): ReadonlyArray<Change> {
  return plan._tag === "Update" || plan._tag === "Foreign" ? plan.changes : [];
}

/** The resource a plan is for, as `kind name (id)`. */
function subject(planned: ResourcePlan): string {
  return `${planned.kind} ${planned.name} (${planned.owner.id})`;
}

/**
 * A plan as terminal text: the resource and the verdict, then one line per change.
 *
 * @param planned - The plan.
 * @returns The text, without a final newline.
 */
export function formatPlan(planned: ResourcePlan): string {
  const lines = [`Plan: ${subject(planned)}: ${verdict(planned.plan)}.`];
  for (const change of changesOf(planned.plan)) {
    lines.push(`  ${change.path}: ${change.observed} -> ${change.desired}`);
  }
  return lines.join("\n");
}

/**
 * A deploy's result as terminal text: what was applied, then the read-back, one fact per line.
 *
 * @param deployed - The deploy's result.
 * @returns The text, without a final newline.
 */
export function formatDeployed(deployed: Deployed): string {
  const lines = [`Deployed: ${APPLIED_TEXT[deployed.applied]}.`];
  for (const fact of deployed.facts) lines.push(`  ${fact.label}: ${fact.value}`);
  return lines.join("\n");
}

/** Text as a markdown code span that no backtick inside it can end early. */
function code(text: string): string {
  const flat = text.replaceAll(/\s+/gu, " ");
  return flat.includes("`") ? `\`\` ${flat} \`\`` : `\`${flat}\``;
}

/** Text as one markdown table cell. */
function cell(text: string): string {
  return text.replaceAll("|", "\\|");
}

/**
 * Text as Markdown prose on one line, with Markdown's special characters escaped.
 *
 * @param text - The text.
 * @returns The escaped text.
 */
export function escapeMarkdown(text: string): string {
  return text.replaceAll(/\s+/gu, " ").replaceAll(/([\\`*_[\]<>|#])/gu, "\\$1");
}

/**
 * A report as GitHub job-summary markdown.
 *
 * @param report - The report.
 * @returns The markdown, ending with a blank line, so a report appended after it starts a block of its own.
 */
export function toMarkdown(report: Report): string {
  const lines = [`### ${escapeMarkdown(`${report.stack}, stage ${report.stage}: ${report.command}`)}`, ""];
  if (Option.isSome(report.plan)) {
    const planned = report.plan.value;
    lines.push(
      `**Plan.** ${code(planned.kind)} ${code(planned.name)} (${code(planned.owner.id)}): ${escapeMarkdown(verdict(planned.plan))}.`,
      ""
    );
    const changes = changesOf(planned.plan);
    if (changes.length > 0) {
      lines.push("| Property | Observed | Desired |", "| --- | --- | --- |");
      for (const change of changes) {
        lines.push(
          `| ${cell(code(change.path))} | ${cell(code(change.observed))} | ${cell(code(change.desired))} |`
        );
      }
      lines.push("");
    }
  }
  switch (report.outcome._tag) {
    case "Planned":
      lines.push("**Result.** Planned only, nothing was written.");
      break;
    case "Deployed": {
      const { applied, facts } = report.outcome.deployed;
      lines.push(`**Result.** Deployed: ${escapeMarkdown(APPLIED_TEXT[applied])}.`, "");
      lines.push("| Read back | Value |", "| --- | --- |");
      for (const fact of facts)
        lines.push(`| ${cell(escapeMarkdown(fact.label))} | ${cell(code(fact.value))} |`);
      break;
    }
    case "Failed":
      lines.push(`**Failed.** ${escapeMarkdown(report.outcome.message)}`);
      break;
  }
  return `${lines.join("\n")}\n\n`;
}
