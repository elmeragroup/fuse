import fc from "fast-check";
import maxMetadata from "libphonenumber-js/metadata.max.json";
import { describe, expect, it } from "vitest";

import * as BaseEditor from "../../../test/phone-base/phone-editor";
import { phoneEditorFixtures } from "../../../test/phone-editor-fixtures";
import { CALLING_CODES, TRACE_CODES } from "../../../test/phone-number-oracle";
import type { TraceCode } from "../../../test/phone-number-oracle";
import {
  NATIONAL_NUMBERS,
  pasteText,
  traceCatalog,
  traceCode,
  traceFormat,
  traceUserAction,
} from "../../../test/phone-trace-arbitraries";
import type { TraceFormat, TraceUserAction } from "../../../test/phone-trace-arbitraries";
import * as PhoneEditor from "./phone-editor";
import type { PhoneEditorProps, PhoneEditorState } from "./phone-editor";
import { defaultMetadata } from "./phone-engine";

/**
 * Unit under test: `PhoneEditor` without `countryCode`. Oracle: the #586 editor, frozen in
 * `test/phone-base`.
 *
 * Without `countryCode` the field behaves exactly as it did before controlled country. The oracle
 * is that editor itself, frozen in `test/phone-base` as #586 left it: every generated trace runs
 * through both, with the same props and parent answers. After every step the two must agree on
 * what the field shows, its display, output, country and caret, and on what `onChange` hears.
 * Metadata comes as distinct min and max documents only: a shallow copy of one is the same catalog
 * since the structural metadata key, a deliberate change from the base, which compared by identity.
 *
 * One departure is deliberate (#1256). New metadata reads a national entry the field holds again
 * as typing it reads it, where the base read it by its international form and dropped its trunk
 * prefix. A metadata change is exempt when the field may show a national entry in the shown
 * country, the new props still offer that country, and the same render brings no new value, or
 * only the output of a proposal the editor still holds. The entry is one the user typed or pasted
 * in national form, the one behind a proposal the editor still holds, or a value or default the
 * parent gave. From then on the two editors may hold different numbers behind the same display,
 * so the base comparison stops for the rest of the trace, and only the steering check runs. Every
 * other metadata change is compared in full. The property after this suite checks what the field
 * shows after the departure.
 */
describe("PhoneEditor without countryCode, against the base editor", () => {
  type Code = TraceCode;
  type Format = TraceFormat;

  type Props = {
    readonly value?: string;
    readonly defaultValue?: string;
    readonly defaultCountryCode?: Code;
    readonly countries: readonly Code[];
    readonly outputFormat: Format;
    readonly preserveOnCountryChange: boolean;
    readonly international: boolean;
    readonly formatOnType: boolean;
    readonly autoDetectCountry: boolean;
    readonly metadata: "min" | "max";
  };
  type Answer = "echo" | "reject" | "countryless" | "later";
  type Step =
    | { readonly kind: "user"; readonly action: TraceUserAction; readonly answer: Answer }
    | {
        readonly kind: "answer";
        readonly answer: Exclude<Answer, "later">;
        /** Props the parent changes in the same render as its answer. */
        readonly change: Partial<Props>;
      }
    | { readonly kind: "reset" }
    | {
        readonly kind: "props";
        readonly change: Partial<Props>;
        /** The parent gives up control of the value in the same render. */
        readonly releaseValue: boolean;
      };

  /** Both editors' props for `props`; the live one never sees `countryCode`. */
  function editorProps({ metadata, ...rest }: Props): PhoneEditorProps {
    return { ...rest, metadata: metadata === "max" ? maxMetadata : defaultMetadata };
  }

  /** What a parent observes of a state, as plain data. */
  function observed(view: BaseEditor.PhoneEditorView | PhoneEditor.PhoneEditorView) {
    const { displayValue, outputValue, country, selection } = view;
    return {
      display: displayValue,
      output: outputValue,
      country: country.code,
      selection: selection && { start: selection.start, end: selection.end, direction: selection.direction },
    };
  }

  const liveFixtures = phoneEditorFixtures(PhoneEditor);
  const baseFixtures = phoneEditorFixtures(BaseEditor);

  function act(action: TraceUserAction) {
    switch (action.kind) {
      case "pick":
        return {
          live: (state: PhoneEditorState) => PhoneEditor.selectCountry(state, action.country),
          base: (state: BaseEditor.PhoneEditorState) => BaseEditor.selectCountry(state, action.country),
        };
      case "paste": {
        const text = pasteText(action.country, action.form);
        return {
          live: (state: PhoneEditorState) => PhoneEditor.paste(state, text),
          base: (state: BaseEditor.PhoneEditorState) => BaseEditor.paste(state, text),
        };
      }
      case "edit":
        return {
          live: (state: PhoneEditorState) => liveFixtures.fill(state, action.digits),
          base: (state: BaseEditor.PhoneEditorState) => baseFixtures.fill(state, action.digits),
        };
      default:
        return unhandled(action);
    }
  }

  /** A country code the field showed, as one of the generated codes; it gives no other. */
  function asCode(code: string): Code {
    const known = TRACE_CODES.find((candidate) => candidate === code);
    if (!known) throw new Error(`the field gave ${code}, outside the generated catalog`);
    return known;
  }

  function unhandled(unexpected: never): never {
    throw new Error(`unhandled ${JSON.stringify(unexpected)}`);
  }

  /** `country` when `value` is a national entry there, digits with no `+` or `00` prefix; else null. */
  function nationalIn(value: string | undefined, country: string): Code | null {
    const digits = value?.replace(/[^\d+]/g, "") ?? "";
    return digits === "" || digits.startsWith("+") || digits.startsWith("00") ? null : asCode(country);
  }

  /** `country` when a fill or paste enters a national entry there; else null. */
  function enteredIn(action: TraceUserAction, country: string): Code | null {
    switch (action.kind) {
      case "edit":
        return nationalIn(action.digits, country);
      case "paste":
        return action.form === "national" ? asCode(country) : null;
      case "pick":
        return null;
      default:
        return unhandled(action);
    }
  }

  /**
   * Both editors part way through a trace, and what the comparison knows of them. An entry is known
   * by the country it is national in, or null when it is no national entry.
   */
  type Trace = {
    readonly props: Props;
    readonly live: PhoneEditorState;
    readonly base: BaseEditor.PhoneEditorState;
    /** What `onChange` heard on the last user step, for the parent's answer. */
    readonly heard: string | null;
    /**
     * The entry the field shows when no proposal waits: one the user typed or pasted, or the
     * parent took, or a default. A controlled field with none shows its value.
     */
    readonly shown: Code | null;
    /**
     * The entry behind a controlled field's proposal while the parent has yet to take it, kept
     * only while the live editor still holds a proposal.
     */
    readonly waiting: { readonly entry: Code | null } | null;
    /** Set by an exempted metadata change, for the rest of the trace. */
    readonly paused: boolean;
  };

  /**
   * The entries the field may show: the one behind a waiting proposal, the one it showed before,
   * and a controlled value, which the field reads again on some changes, such as a new format or
   * one that drops a waiting proposal.
   */
  function entries({ props, live, shown, waiting }: Trace): readonly (Code | null)[] {
    const value =
      props.value === undefined ? null : nationalIn(props.value, PhoneEditor.view(live).country.code);
    return [waiting?.entry ?? null, shown, value];
  }

  /** Checks one step: no steering notice ever, and while not paused, the same observations. */
  function compare({ live, base, paused }: Trace, label: string): void {
    expect(PhoneEditor.steeredNotice(live), `no steering without countryCode, ${label}`).toBeNull();
    if (paused) return;
    expect(observed(PhoneEditor.view(live)), label).toEqual(observed(BaseEditor.view(base)));
  }

  /**
   * Both editors given `next`. A metadata change that keeps the entries the field may show pauses
   * the comparison when one of them is national in the shown country and `next` still offers that
   * country. That is the deliberate departure (#1256).
   */
  function render(trace: Trace, next: Props, label: string): Trace {
    const { props, live, waiting } = trace;
    const view = PhoneEditor.view(live);
    const newValue = next.value !== props.value ? next.value : undefined;
    // The output of a proposal the editor holds. An uncontrolled one whose output repeats the
    // output before sent `onChange` nothing. A controlled one that repeats the parent's value
    // cannot be what a new value takes.
    const { proposed } = PhoneEditor.observeCountry(live);
    const proposal = proposed === null ? null : (PhoneEditor.proposedValue(live) ?? view.outputValue);
    const takesProposal = newValue !== undefined && newValue === proposal;
    // No new value, or the output of the proposal, keeps the entry the field shows. Any other new
    // value is read fresh, even one that equals the output.
    const keeps = newValue === undefined || takesProposal;
    // The entry behind a proposal the new value takes, which a controlled field held as waiting.
    const taken = waiting === null ? trace.shown : waiting.entry;
    // A new value that takes a proposal leaves only the proposal's entry, in the proposal's
    // country. The entry shown before and the old value's go with it.
    const exempt =
      !trace.paused &&
      next.metadata !== props.metadata &&
      keeps &&
      (proposed !== null && takesProposal
        ? taken === proposed.code && next.countries.includes(taken)
        : entries(trace).some((entry) => entry === view.country.code && next.countries.includes(entry)));
    const nextLive = PhoneEditor.reconcile(live, editorProps(next));
    const nextCountry = PhoneEditor.view(nextLive).country.code;
    const shown = keeps ? (takesProposal ? taken : trace.shown) : nationalIn(newValue, nextCountry);
    const valueEntry = props.value === undefined ? null : nationalIn(props.value, view.country.code);
    const after: Trace = {
      ...trace,
      props: next,
      live: nextLive,
      base: BaseEditor.reconcile(trace.base, editorProps(next)),
      // A parent that gives up control leaves the entry the field showed, its value's or one it
      // took, as an uncontrolled entry, and drops a proposal it had yet to take. An entry the field
      // moved to another country reads differently there.
      shown:
        next.value === undefined && props.value !== undefined
          ? ([trace.shown, valueEntry].find((entry) => entry === nextCountry) ?? null)
          : shown === nextCountry
            ? shown
            : null,
      waiting:
        newValue === undefined &&
        next.value !== undefined &&
        nextCountry === view.country.code &&
        PhoneEditor.observeCountry(nextLive).proposed !== null
          ? waiting
          : null,
      paused: trace.paused || exempt,
    };
    compare(after, label);
    return after;
  }

  /** The parent's answer to what `onChange` heard, with `change` in the same render. */
  function answer(
    trace: Trace,
    kind: Exclude<Answer, "later">,
    label: string,
    change: Partial<Props> = {}
  ): Trace {
    const { props, heard } = trace;
    const cleared = { ...trace, heard: null };
    if (props.value === undefined || heard === null || kind === "reject") {
      return render(cleared, { ...props, ...change }, label);
    }
    const digits = heard.replace(/[^\d+]/g, "");
    const answered = kind === "echo" ? heard : digits.replace(/^\+\d{2,3}/, "");
    return render(cleared, { ...props, value: answered, ...change }, label);
  }

  /** A user action on both editors, then the parent's answer. */
  function userStep(trace: Trace, action: TraceUserAction, reply: Answer, label: string): Trace {
    const { live: liveAct, base: baseAct } = act(action);
    const country = PhoneEditor.view(trace.live).country.code;
    const live = liveAct(trace.live);
    const base = baseAct(trace.base);
    const said = PhoneEditor.proposedValue(live);
    if (!trace.paused) expect(said, `onChange hears the same, ${label}`).toBe(BaseEditor.proposedValue(base));
    // A fill or paste replaces the entry. A pick of an offered country moves the field there, and
    // carries the entry when `preserveOnCountryChange` keeps the digits, else clears it. Any other
    // pick changes nothing.
    const unchanged =
      action.kind === "pick" &&
      (action.country === country || !trace.props.countries.includes(action.country));
    const carried = trace.props.preserveOnCountryChange && entries(trace).some((held) => held !== null);
    const entry = action.kind !== "pick" ? enteredIn(action, country) : carried ? action.country : null;
    const proposes = trace.props.value !== undefined && said !== null;
    // A controlled field's proposal waits for the parent, also one that repeats its value.
    const waits = trace.props.value !== undefined && PhoneEditor.observeCountry(live).proposed !== null;
    const acted: Trace = unchanged
      ? { ...trace, live, base, heard: said }
      : {
          ...trace,
          live,
          base,
          heard: said,
          shown: proposes ? trace.shown : entry,
          waiting: waits ? { entry } : null,
        };
    compare(acted, label);
    return reply === "later"
      ? render(acted, trace.props, `${label} (unanswered)`)
      : answer(acted, reply, label);
  }

  /** One generated step on both editors. */
  function stepOn(trace: Trace, step: Step, label: string): Trace {
    switch (step.kind) {
      case "user":
        return userStep(trace, step.action, step.answer, label);
      case "answer":
        return answer(trace, step.answer, label, step.change);
      case "reset": {
        if (trace.props.value !== undefined) return trace;
        const live = PhoneEditor.reset(trace.live);
        const reset: Trace = {
          ...trace,
          live,
          base: BaseEditor.reset(trace.base),
          shown: nationalIn(trace.props.defaultValue, PhoneEditor.view(live).country.code),
          waiting: null,
        };
        compare(reset, label);
        return reset;
      }
      case "props": {
        const merged: Props = { ...trace.props, ...step.change };
        return render(
          trace,
          step.releaseValue ? (({ value: _released, ...rest }) => rest)(merged) : merged,
          label
        );
      }
      default:
        return unhandled(step);
    }
  }

  function run(initial: Props, steps: readonly Step[]): void {
    const live = PhoneEditor.create(editorProps(initial));
    let trace: Trace = {
      props: initial,
      live,
      base: BaseEditor.create(editorProps(initial)),
      heard: null,
      shown: nationalIn(initial.value ?? initial.defaultValue, PhoneEditor.view(live).country.code),
      waiting: null,
      paused: false,
    };
    compare(trace, "mount");
    for (const [index, step] of steps.entries()) {
      trace = stepOn(trace, step, `step ${index + 1}: ${JSON.stringify(step)}`);
    }
  }

  const code = traceCode;
  const catalog = traceCatalog;
  const format = traceFormat;
  const number = fc.constantFrom(
    "",
    "+4741234567",
    "+46701234567",
    "+4779123456",
    "41234567",
    "070-123 45 67",
    // International entries written with spacing and dashes, kept as typed.
    "+47 41 23 45 67",
    "+46 70-123 45 67",
    // Forms libphonenumber normalizes: a bracketed trunk zero, and the `00` prefix.
    "+46 (0)70-123 45 67",
    "0046 70 123 45 67",
    // Partial international values, and trunk prefixes repeated after the calling code, which
    // libphonenumber strips once per parse.
    "+46",
    "+4600",
    "+467",
    "+4600701234567",
    "+44 (0)0 20 7946 0958"
  );
  const initialProps: fc.Arbitrary<Props> = fc.record(
    {
      value: number,
      defaultValue: number,
      defaultCountryCode: code,
      countries: catalog,
      outputFormat: format,
      preserveOnCountryChange: fc.boolean(),
      international: fc.boolean(),
      formatOnType: fc.boolean(),
      autoDetectCountry: fc.boolean(),
      metadata: fc.constantFrom<"min" | "max">("min", "max"),
    },
    {
      requiredKeys: [
        "countries",
        "outputFormat",
        "preserveOnCountryChange",
        "international",
        "formatOnType",
        "autoDetectCountry",
        "metadata",
      ],
    }
  );
  const userAction = traceUserAction;
  /**
   * Any subset of the props a render can change at once: the value, which takes control, the
   * defaults, the catalog, the format, the flags, detection and the metadata. Several at once
   * reach `reconcile` together, as a value with a new catalog, or a format while a proposal waits.
   */
  const compoundChange: fc.Arbitrary<Partial<Props>> = fc.record(
    {
      value: number,
      defaultValue: number,
      defaultCountryCode: code,
      countries: catalog,
      outputFormat: format,
      preserveOnCountryChange: fc.boolean(),
      international: fc.boolean(),
      formatOnType: fc.boolean(),
      autoDetectCountry: fc.boolean(),
      metadata: fc.constantFrom<"min" | "max">("min", "max"),
    },
    { requiredKeys: [] }
  );
  const propsStep = (change: Partial<Props>, releaseValue = false) => ({
    kind: "props" as const,
    change,
    releaseValue,
  });
  const step: fc.Arbitrary<Step> = fc.oneof(
    {
      weight: 3,
      arbitrary: fc.record({
        kind: fc.constant("user" as const),
        action: userAction,
        answer: fc.constantFrom<Answer>("echo", "reject", "countryless", "later"),
      }),
    },
    fc.record({
      kind: fc.constant("answer" as const),
      answer: fc.constantFrom("echo", "reject", "countryless"),
      change: fc.oneof({ weight: 3, arbitrary: fc.constant({}) }, compoundChange),
    }),
    fc.constant({ kind: "reset" as const }),
    fc.oneof(
      code.map((defaultCountryCode) => propsStep({ defaultCountryCode })),
      number.map((defaultValue) => propsStep({ defaultValue })),
      fc.boolean().map((preserveOnCountryChange) => propsStep({ preserveOnCountryChange })),
      catalog.map((countries) => propsStep({ countries })),
      format.map((outputFormat) => propsStep({ outputFormat })),
      fc.boolean().map((international) => propsStep({ international })),
      fc.boolean().map((formatOnType) => propsStep({ formatOnType })),
      fc.boolean().map((autoDetectCountry) => propsStep({ autoDetectCountry })),
      fc.constantFrom<"min" | "max">("min", "max").map((metadata) => propsStep({ metadata })),
      number.map((value) => propsStep({ value })),
      // The parent gives up control of the value, alone or with other changes.
      fc.constant(propsStep({}, true)),
      fc.tuple(compoundChange, fc.boolean()).map(([change, release]) => propsStep(change, release))
    )
  );

  const swedish: Props = {
    defaultCountryCode: "SE",
    countries: ["SE", "FI"],
    outputFormat: "e164",
    preserveOnCountryChange: false,
    international: false,
    formatOnType: false,
    autoDetectCountry: false,
    metadata: "min",
  };
  /** The Swedish props without a default country, as the shrunk #1321 traces start. */
  const { defaultCountryCode: _sweden, ...noDefaultCountry } = swedish;
  /**
   * Traces that once passed with a metadata change exempted wrongly, so a regression there went
   * unseen, and traces that departed from the base (#1321).
   */
  const examples: [Props, Step[]][] = [
    // A new value arrives, with new metadata or before it. It equals the output, but no proposal
    // waits, so the field reads the value, not the default.
    [{ ...swedish, defaultValue: "070-123 45 67" }, [propsStep({ value: "+46701234567", metadata: "max" })]],
    [
      { ...swedish, defaultValue: "070-123 45 67", formatOnType: true },
      [propsStep({ value: "+46701234567" }), propsStep({ metadata: "max" })],
    ],
    // A paste the parent leaves, which the next render discards, no longer waits at the swap.
    [
      { ...swedish, value: "+46701234567", outputFormat: "national" },
      [
        { kind: "user", action: { kind: "paste", country: "FI", form: "national" }, answer: "later" },
        propsStep({ formatOnType: true }),
        propsStep({ metadata: "max" }),
      ],
    ],
    // A parent that gives up control drops the paste it left, and the field keeps showing its value.
    [
      { ...swedish, value: "+46701234567", outputFormat: "national", formatOnType: true },
      [
        { kind: "user", action: { kind: "paste", country: "FI", form: "national" }, answer: "later" },
        propsStep({}, true),
        propsStep({ metadata: "max" }),
      ],
    ],
    // A new value that takes an international paste exempts nothing, though the field showed a
    // national entry before it.
    [
      { ...swedish, value: "070-123 45 67" },
      [
        { kind: "user", action: { kind: "paste", country: "NO", form: "plain" }, answer: "later" },
        { kind: "answer", answer: "echo", change: { metadata: "max" } },
      ],
    ],
    // A render that shows a proposal, changes the output format and replaces the catalog reads the
    // held value again when the carried proposal does not submit it (#1321). Seeds 7, 19 and 22,
    // shrunk. A new value that equals the shown paste's output takes control with the min metadata.
    [
      { ...noDefaultCountry, countries: ["SE"], outputFormat: "national", metadata: "max" },
      [
        { kind: "user", action: { kind: "paste", country: "SE", form: "plain" }, answer: "echo" },
        {
          kind: "answer",
          answer: "echo",
          change: { value: "070-123 45 67", outputFormat: "e164", metadata: "min" },
        },
      ],
    ],
    // An echo of a Finnish paste in a Svalbard-only field, with a catalog that offers Finland.
    [
      { ...noDefaultCountry, countries: ["SJ"] },
      [
        { kind: "answer", answer: "echo", change: { value: "" } },
        propsStep({ outputFormat: "national" }),
        { kind: "user", action: { kind: "paste", country: "FI", form: "plain" }, answer: "later" },
        { kind: "answer", answer: "echo", change: { countries: ["FI"], outputFormat: "e164" } },
      ],
    ],
    // A held value that a waiting pick repeats, under new metadata and international output.
    [
      { ...noDefaultCountry, countries: ["FI"] },
      [
        propsStep({ value: "+44 (0)0 20 7946 0958", countries: ["SE", "SJ"], preserveOnCountryChange: true }),
        { kind: "user", action: { kind: "pick", country: "SJ" }, answer: "echo" },
        { kind: "user", action: { kind: "pick", country: "SE" }, answer: "echo" },
        { kind: "answer", answer: "echo", change: { outputFormat: "international", metadata: "max" } },
      ],
    ],
  ];

  it("shows and reports what the base editor does, after every step", () => {
    fc.assert(
      fc.property(initialProps, fc.array(step, { maxLength: 12 }), (initial, steps) => {
        run(initial, steps);
      }),
      { seed: 20261112, numRuns: 1000, examples }
    );
  });
});

/**
 * Unit under test: `PhoneEditor.reconcile` given new metadata over a national entry. Oracle: the
 * same entry typed fresh under the new props (#1256).
 *
 * The differential above stops comparing after this departure, so this property checks it. The
 * field shows a national entry the user typed, perhaps after a change of format flags, and the
 * metadata changes between the min and max documents with the entry's country still offered. The
 * field must then show and submit what typing the same entry under the new props gives. The entry
 * is a trace country's national number, typed with or without its trunk prefix or behind its
 * calling code with no `+` (#1307), or a lone trunk `0`. It runs uncontrolled and controlled, under `defaultCountryCode` or `countryCode`.
 */
describe("PhoneEditor, a typed national entry under new metadata", () => {
  const { fill, shown } = phoneEditorFixtures(PhoneEditor);

  /** A controlled field and the value its parent holds. */
  type Parent = { readonly state: PhoneEditorState; readonly value: string };

  type Flags = {
    readonly outputFormat: TraceFormat;
    readonly international: boolean;
    readonly formatOnType: boolean;
  };

  /** Format flags with an output format from `formats`. */
  const flags = (formats: fc.Arbitrary<TraceFormat>): fc.Arbitrary<Flags> =>
    fc.record({ outputFormat: formats, international: fc.boolean(), formatOnType: fc.boolean() });

  /**
   * National entries of `country`: its number, behind its calling code with no `+`, with its
   * trunk prefix where it writes one, and that prefix alone.
   */
  function entriesOf(country: TraceCode): readonly string[] {
    const trunked = pasteText(country, "national");
    const number = NATIONAL_NUMBERS[country];
    const dialed = [number, CALLING_CODES[country] + number];
    return trunked === number ? dialed : [...dialed, trunked, trunked.slice(0, 1)];
  }

  /**
   * The field after typing `entry` under the first of `renders`, then each later one. A controlled
   * field's parent holds its value, `""` at first, and takes each proposal.
   */
  function typed(entry: string, renders: readonly PhoneEditorProps[], controlled: boolean) {
    const [first, ...rest] = renders;
    if (first === undefined) throw new Error("typed needs props to mount with");
    if (!controlled) return rest.reduce(PhoneEditor.reconcile, fill(PhoneEditor.create(first), entry));
    const render = ({ state, value }: Parent, props: PhoneEditorProps): Parent => {
      const proposal = PhoneEditor.proposedValue(state);
      const held = proposal ?? value;
      return { state: PhoneEditor.reconcile(state, { ...props, value: held }), value: held };
    };
    const typedIn = { state: fill(PhoneEditor.create({ ...first, value: "" }), entry), value: "" };
    return rest.reduce(render, render(typedIn, first)).state;
  }

  // A controlled parent holds the text it took. The min and max documents format some numbers
  // differently in `national` and `international`, so the field would then read that older text
  // again. `e164` and `raw` text is the same under both.
  const controlledFormat = fc.constantFrom<TraceFormat>("e164", "raw");

  /**
   * One run: the catalog, the entry and its country, the flags before and after, and the props.
   * Under a controlled country a controlled field keeps a draft only while it submits the text the
   * parent holds, which is in the output format it was taken in, so that format stays.
   */
  const setup = fc
    .tuple(traceCatalog, fc.boolean(), fc.boolean())
    .chain(([countries, controlled, controlledCountry]) => {
      const formats = controlled ? controlledFormat : traceFormat;
      return flags(formats).chain((before) => {
        const later =
          controlled && controlledCountry ? flags(fc.constant(before.outputFormat)) : flags(formats);
        return fc.record({
          countries: fc.constant(countries),
          typedIn: fc
            .constantFrom(...countries)
            .chain((country) =>
              fc.record({ country: fc.constant(country), entry: fc.constantFrom(...entriesOf(country)) })
            ),
          before: fc.constant(before),
          after: fc.option(later, { nil: undefined }),
          autoDetectCountry: fc.boolean(),
          metadata: fc.constantFrom("min", "max"),
          controlled: fc.constant(controlled),
          controlledCountry: fc.constant(controlledCountry),
        });
      });
    });

  it("shows and submits what typing the entry under the new props gives", () => {
    fc.assert(
      fc.property(setup, (run) => {
        const { countries, typedIn, before, after, controlled, controlledCountry } = run;
        const { country, entry } = typedIn;
        const place = controlledCountry ? { countryCode: country } : { defaultCountryCode: country };
        const common = { countries, autoDetectCountry: run.autoDetectCountry, ...place };
        const swapped = run.metadata === "min" ? maxMetadata : defaultMetadata;
        const metadata = run.metadata === "min" ? defaultMetadata : maxMetadata;
        const typedProps = { ...common, ...before, metadata };
        const flagged = { ...common, ...(after ?? before), metadata };
        const next = { ...flagged, metadata: swapped };
        // The same entry typed under the new metadata, through the same change of flags.
        const fresh = [{ ...typedProps, metadata: swapped }, next];
        expect(shown(typed(entry, [typedProps, flagged, next], controlled))).toEqual(
          shown(typed(entry, fresh, controlled))
        );
      }),
      { seed: 20261202, numRuns: 1000 }
    );
  });
});
