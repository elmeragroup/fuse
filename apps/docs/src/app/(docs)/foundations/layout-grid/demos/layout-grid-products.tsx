"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Card } from "@elmeragroup/fuse/card";
import { Field } from "@elmeragroup/fuse/field";
import { Heading } from "@elmeragroup/fuse/heading";
import { Switch } from "@elmeragroup/fuse/switch";
import { Text } from "@elmeragroup/fuse/text";

/**
 * Draws a screen at its real width, then scales the drawing down to fit the preview, so the grid
 * inside lays out as it does in the app.
 */
function ScaledScreen({ width, children }: { width: number; children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const screen = screenRef.current;
    if (stage === null || screen === null) return;
    const measure = () => {
      const next = Math.min(1, stage.clientWidth / width);
      setScale(next);
      setHeight(screen.offsetHeight * next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(screen);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      ref={stageRef}
      className="h-(--stage-height) w-full overflow-hidden"
      style={{ "--stage-height": `${String(height)}px` }}>
      <div
        ref={screenRef}
        aria-hidden
        className="w-(--screen-width) origin-top-left scale-(--screen-scale) overflow-hidden rounded-lg border bg-background"
        style={{ "--screen-width": `${String(width)}px`, "--screen-scale": String(scale) }}>
        {children}
      </div>
    </div>
  );
}

/** The grid's columns, drawn over the content when `show` is on, as a design tool shows a layout grid. */
function Columns({ count, grid, show }: { count: 8 | 12; grid: string; show: boolean }) {
  if (!show) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 grid ${grid}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="bg-info/20" />
      ))}
    </div>
  );
}

/** A card that names what it holds. */
function Panel({ title, description, className }: { title: string; description: string; className: string }) {
  return (
    <Card.Root className={className}>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{description}</Card.Description>
      </Card.Header>
      <Card.Content>
        <div className="flex flex-col gap-2">
          <div className="h-3 rounded-sm bg-foreground/10" />
          <div className="h-3 w-2/3 rounded-sm bg-foreground/10" />
        </div>
      </Card.Content>
    </Card.Root>
  );
}

/**
 * Funnel's order page as the grid lays it out: a wireframe of the target, not a copy of the app. A
 * 1440px window with the sidebar on the left leaves about 1180px of content area: 12 columns, 24px
 * gutters and a 32px margin.
 */
function Funnel({ showColumns }: { showColumns: boolean }) {
  return (
    <div className="flex">
      <div aria-hidden className="flex w-64 shrink-0 flex-col gap-3 border-e bg-muted p-4">
        <Text weight="medium">Funnel</Text>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="h-3 rounded-sm bg-foreground/15" />
        ))}
      </div>
      <div className="min-w-0 flex-1 px-8 py-8">
        <Heading level={1}>Bestilling</Heading>
        <div className="relative">
          <div className="relative grid grid-cols-12 gap-6">
            <Panel title="Kunde" description="Span 4" className="col-span-4" />
            <Panel title="Produkt" description="Span 4" className="col-span-4" />
            <Panel title="Oppsummering" description="Span 4" className="col-span-4" />
            <Panel title="Tillegg" description="Span 8" className="col-span-8" />
            <Panel title="Pris" description="Span 4" className="col-span-4" />
          </div>
          <Columns count={12} grid="grid-cols-12 gap-6" show={showColumns} />
        </div>
      </div>
    </div>
  );
}

/**
 * Min side's front page as the grid lays it out: a wireframe of the target, not a copy of the app. The
 * 680px container sits centered in a 1280px window and caps the grid at 8 columns with 24px gutters.
 */
function MinSide({ showColumns }: { showColumns: boolean }) {
  return (
    <div>
      <div aria-hidden className="flex h-14 items-center border-b bg-muted px-8">
        <Text weight="medium">Min side</Text>
      </div>
      <div className="mx-auto max-w-170 py-8">
        <Heading level={1}>Hei, Kari</Heading>
        <div className="relative">
          <div className="relative grid grid-cols-8 gap-6">
            <Panel title="Strømavtale" description="Span 8" className="col-span-8" />
            <Panel title="Pris nå" description="Span 4" className="col-span-4" />
            <Panel title="Neste faktura" description="Span 4" className="col-span-4" />
            <Panel title="Fakturaer" description="Span 8" className="col-span-8" />
          </div>
          <Columns count={8} grid="grid-cols-8 gap-6" show={showColumns} />
        </div>
      </div>
    </div>
  );
}

export function LayoutGridProducts() {
  const [showColumns, setShowColumns] = useState(true);
  return (
    <div className="flex w-full flex-col gap-6">
      <Field.Root className="flex flex-row items-center gap-3">
        <Switch checked={showColumns} onCheckedChange={setShowColumns} />
        <Field.Label>Show columns</Field.Label>
      </Field.Root>
      <div className="flex flex-col gap-2">
        <Text weight="medium">Funnel, target layout: sidebar on the left, 12 columns</Text>
        <ScaledScreen width={1440}>
          <Funnel showColumns={showColumns} />
        </ScaledScreen>
      </div>
      <div className="flex flex-col gap-2">
        <Text weight="medium">Min side, target layout: the 680px container, 8 columns</Text>
        <ScaledScreen width={1280}>
          <MinSide showColumns={showColumns} />
        </ScaledScreen>
      </div>
    </div>
  );
}
