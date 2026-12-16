"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Card } from "@elmeragroup/fuse/card";
import { Field } from "@elmeragroup/fuse/field";
import { Slider } from "@elmeragroup/fuse/slider";
import { Switch } from "@elmeragroup/fuse/switch";
import { Text } from "@elmeragroup/fuse/text";

/** Below a 768px window the Sidebar moves into a Sheet. */
const SHEET_BELOW = 768;

/** Columns 5 to 8 show from 8 columns, and 9 to 12 from 12. */
function columnClass(index: number): string {
  if (index >= 8) return "hidden @4xl:block";
  if (index >= 4) return "hidden @2xl:block";
  return "block";
}

const CARDS = [
  { title: "Usage this month", span: "col-span-4 @2xl:col-span-8" },
  { title: "Price now", span: "col-span-4" },
  { title: "Next invoice", span: "col-span-4" },
  { title: "Agreement", span: "col-span-4" },
  { title: "Meter point", span: "col-span-4" },
] as const;

/**
 * Draws a window of the chosen width at real size, then scales the drawing down to fit the preview.
 * The grid inside reads its content area through real container queries, so the columns it shows
 * are the ones an app of that width gets.
 */
export function LayoutGridWindow() {
  const [windowWidth, setWindowWidth] = useState(1200);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const [readout, setReadout] = useState("");
  const marginRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const frame = windowRef.current;
    const margin = marginRef.current;
    const grid = gridRef.current;
    if (stage === null || frame === null || margin === null || grid === null) return;
    const measure = () => {
      const next = Math.min(1, stage.clientWidth / windowWidth);
      setScale(next);
      setHeight(frame.offsetHeight * next);

      // Read unscaled layout pixels. The rem-based sidebar, margins and grid all follow the root.
      const { gridTemplateColumns, columnGap } = getComputedStyle(grid);
      const columns = gridTemplateColumns.split(" ").length;
      const { width, paddingInlineStart } = getComputedStyle(margin);
      setReadout(
        `Content area ${width}: ${String(columns)} columns, ${columnGap} gutters, ${paddingInlineStart} margin.`
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(frame);
    // Its content box changes with the margins even when the window stays the same size.
    observer.observe(margin);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [windowWidth]);

  const showSidebar = sidebarOpen && windowWidth >= SHEET_BELOW;

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-4">
        <div className="w-full">
          <Slider
            label="Window width"
            showValue
            minValue={360}
            maxValue={1440}
            step={8}
            value={windowWidth}
            onChange={setWindowWidth}
          />
        </div>
        <Field.Root className="flex flex-row items-center gap-3">
          <Switch checked={sidebarOpen} onCheckedChange={setSidebarOpen} />
          <Field.Label>Sidebar</Field.Label>
        </Field.Root>
      </div>
      <Text size="sm" variant="muted">
        {readout}
        {sidebarOpen && !showSidebar ? " Below 768px the sidebar moves into a sheet." : ""}
      </Text>
      <div
        ref={stageRef}
        className="h-(--stage-height) w-full overflow-hidden"
        style={{ "--stage-height": `${String(height)}px` }}>
        <div
          ref={windowRef}
          className="flex w-(--window-width) origin-top-left scale-(--window-scale) overflow-hidden rounded-lg bg-background ring-1 ring-border"
          style={{ "--window-width": `${String(windowWidth)}px`, "--window-scale": String(scale) }}>
          {showSidebar ? (
            <div aria-hidden className="flex w-64 shrink-0 flex-col gap-3 border-e bg-muted p-4">
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="h-3 rounded-sm bg-foreground/15" />
              ))}
            </div>
          ) : null}
          {/* The content area: the grid's container queries read this box. */}
          <div className="@container min-w-0 flex-1">
            <div ref={marginRef} className="@2xl:px-6 @4xl:px-8 px-4 py-6">
              <div className="flex flex-col gap-4">
                <div
                  ref={gridRef}
                  aria-hidden
                  className="@2xl:grid-cols-8 @2xl:gap-6 @4xl:grid-cols-12 grid grid-cols-4 gap-4">
                  {Array.from({ length: 12 }, (_, index) => (
                    <div
                      key={index}
                      className={`text-xs rounded-sm bg-info/15 py-1 text-center text-foreground ${columnClass(index)}`}>
                      {index + 1}
                    </div>
                  ))}
                </div>
                <div className="@2xl:grid-cols-8 @2xl:gap-6 @4xl:grid-cols-12 grid grid-cols-4 gap-4">
                  {CARDS.map(({ title, span }) => (
                    <Card.Root key={title} className={span}>
                      <Card.Content>
                        <Text weight="medium">{title}</Text>
                      </Card.Content>
                    </Card.Root>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
