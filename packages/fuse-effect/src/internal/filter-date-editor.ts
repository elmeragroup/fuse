/**
 * DataTableFilter's date editor: the field's presets and one or two native date inputs, or the
 * consumer's calendar in the `dateEditor` slot, with the presets beside it from a 40rem viewport up.
 */
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as UiSchema from "effect/ui/UiSchema";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { datePresetOffers } from "@elmeragroup/fuse-core/components/data-table-filter/date-presets";
import { completeValues, draftSays } from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import { calendarDateIn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-match";
import {
  allowedOperators,
  findFilter,
  isIsoDate,
  isOperatorOf,
  targetOf,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type { FilterOperator } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";

import { Field as FuseField } from "../field";
import { Input } from "../input";
import { ToggleGroup } from "../toggle-group";
import type { FilterContext } from "./filter-context";
import { FIRST } from "./filter-editor-shared";
import type { DateField } from "./filter-fields";
import { Intent, shownDraft } from "./filter-state";
import type { Session } from "./filter-state";

/**
 * The viewports wide enough for the date presets beside a calendar slot, Tailwind's `sm`. It drives
 * the layout and the presets' arrow-key axis together, so the two never disagree.
 */
const PRESETS_BESIDE_QUERY = "(min-width: 40rem)";

const WideMessage = UiSchema.TaggedEnum({ Changed: { wide: Schema.Boolean } });

/**
 * Whether the viewport is wide enough for the date presets beside a slot now, and narrow where
 * there is no `matchMedia`, as on a server.
 */
const presetsBesideNow = (): boolean =>
  "matchMedia" in globalThis && globalThis.matchMedia(PRESETS_BESIDE_QUERY).matches;

/**
 * Whether the viewport is wide enough for the date presets beside a slot, as a headless part. It
 * starts from the viewport, as React Fuse's `useMediaQuery` does, since the subscription reports
 * only after the first render. The add menu's step morph measures the editor in the render that
 * drills into it, so an editor that changed its layout a render later would end the morph on the
 * wrong size.
 */
const PresetsBeside = Html.component({
  name: "FuseDataTableFilterPresetsBeside",
  model: Schema.Struct({ wide: Schema.Boolean }),
  message: WideMessage,
}).make({
  init: () => ({ wide: presetsBesideNow() }),
  update: { Changed: (_, { wide }) => ({ wide }) },
  subscriptions: () => [
    HtmlSubscription.onMediaQuery(PRESETS_BESIDE_QUERY, (wide) => WideMessage.Changed({ wide })),
  ],
  parts: (_, model) => ({ wide: model.wide }),
});

/** The date in a draft position, or an empty string while it is not set. */
const dateAt = (values: ReadonlyArray<string | number>, index: number): string => {
  const value = values[index];
  return isIsoDate(value) ? value : String(value ?? "");
};

/**
 * The editor for a date filter, with the field's presets and one or two native date inputs, or the
 * consumer's calendar slot in their place. A preset applies and closes. From a 40rem viewport up,
 * the presets stand in a column beside a slot.
 */
export const drawDateEditor = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  session: Session,
  field: DateField<Row>
) => {
  const { h, toMsg } = ctx;
  const filter = findFilter(ctx.filters, session.fieldId);
  const draft = shownDraft(field, session, ctx.filters, undefined);
  const today = calendarDateIn(new Date(), field.timeZone);
  const target = targetOf("date", draft.operator) === "range" ? "range" : "single";
  const allowed = allowedOperators(field);
  const presets = datePresetOffers(field.presets, today, ctx.locale, allowed);
  const pressed = presets.find(({ write }) => draftSays("date", write, filter))?.key;
  const operator: FilterOperator<"date"> = isOperatorOf("date", draft.operator)
    ? draft.operator
    : "isBetween";
  const slot = ctx.dateEditor;
  const complete = completeValues("date", draft);
  const draw = (wide: boolean) => {
    const layout = presets.length === 0 ? undefined : slot !== undefined && wide ? "beside" : "above";
    const beside = layout === "beside";
    const presetGroup =
      presets.length === 0
        ? null
        : ToggleGroup(h, {
            key: `presets:${session.fieldId}`,
            props: {
              value: pressed === undefined ? [] : [pressed],
              items: presets.map((preset) => ({ value: preset.key })),
              orientation: beside ? "vertical" : "horizontal",
            },
            variant: beside ? "default" : "outline",
            size: "sm",
            onEmit: {
              Toggled: ({ value }) => {
                const key = value[0] ?? pressed;
                const preset = presets.find((item) => item.key === key);
                return preset === undefined
                  ? undefined
                  : toMsg(
                      Intent.DraftChanged({
                        operator: preset.write.operator,
                        values: [...preset.write.values],
                        commit: "close",
                      })
                    );
              },
            },
            view: (group) =>
              group
                .root(
                  h.div
                    .attr("aria-label", ctx.format("datePresets"))
                    .class(beside ? slots.presetsBeside() : slots.presets())
                )
                .children(
                  presets.map((preset) =>
                    group
                      .item({
                        element: h.button
                          .key(preset.key)
                          .attrs(preset.key === (pressed ?? presets[0]?.key) ? FIRST : {})
                          .class(beside ? slots.presetBeside() : undefined),
                        value: preset.key,
                      })
                      .children(ctx.format(preset.key))
                  )
                ),
          });
    const body =
      slot === undefined
        ? drawDateInputs(ctx, session, field, target, draft.values, presets.length === 0)
        : // One wrapper in both layouts, boxless above, so a viewport crossing the breakpoint
          // restyles the slot without remounting it.
          h.div.class(beside ? slots.dateSlotBeside() : slots.dateSlot()).children(
            slot(h, {
              field,
              operator,
              target,
              values: complete === undefined ? [] : complete.filter(isIsoDate),
              locale: ctx.locale,
              change: (values) =>
                toMsg(
                  Intent.DraftChanged({
                    operator: draft.operator,
                    values: [...values],
                    commit:
                      completeValues("date", { operator: draft.operator, values }) === undefined
                        ? "none"
                        : target === "single"
                          ? "close"
                          : "settle",
                  })
                ),
            })
          );
    return h.div
      .attrs({ "data-slot": "data-table-filter-date", "data-target": target, "data-presets": layout })
      .class(beside ? slots.dateBeside() : slots.body())
      .children(presetGroup, body);
  };
  return slot === undefined || presets.length === 0
    ? draw(false)
    : PresetsBeside(h, { key: `presets-beside:${session.fieldId}`, view: ({ wide }) => draw(wide) });
};

/**
 * The default date body: one or two native date inputs over the editor's one draft, From and To
 * each in its own position. Typing changes the draft, and a blur settles it, which writes only once
 * every date is set, so an incomplete range survives between blurs. Each input is a Fuse Field, so
 * Field wires its label.
 */
const drawDateInputs = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  session: Session,
  field: DateField<Row>,
  target: "single" | "range",
  values: ReadonlyArray<string | number>,
  /** Whether the first input is the editor's first control, with no presets before it. */
  first: boolean
) => {
  const { h, toMsg } = ctx;
  const names = target === "range" ? [ctx.format("from"), ctx.format("to")] : [field.label];
  const draft = shownDraft(field, session, ctx.filters, undefined);
  return h.div.class(target === "range" ? slots.dateFields() : "").children(
    names.map((name, index) =>
      FuseField(h, {
        // By place, not by the localized label, so a locale change keeps the focused input.
        key: `date:${session.fieldId}:${target}:${String(index)}`,
        props: {},
        view: (frame) =>
          frame.root(h.div.class(slots.dateField())).children(
            frame.label(h.label).children(name),
            Input(h, {
              element: frame
                .control((first && index === 0 ? h.input.attrs(FIRST) : h.input).attr("type", "date"))
                .on("blur", () => toMsg(Intent.DraftSettled({ close: false }))),
              props: { value: dateAt(values, index) },
              onUpdate: ({ value }) =>
                toMsg(
                  Intent.DraftChanged({
                    operator: draft.operator,
                    values: names.map((_, at) => (at === index ? value : dateAt(values, at))),
                  })
                ),
            })
          ),
      })
    )
  );
};
