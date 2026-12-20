// How a value axis tells its layout the step its own format prints, so the layout's shared domain
// leaves room for that axis's labels. Effect UI's chart reads the same step off the axis's element.
import { useCallback, useLayoutEffect, useState } from "react";

import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { coarsestAxisStep } from "@elmeragroup/fuse-core/components/chart/layout/axis-step";

/** Registers a YAxis's step with its layout, and returns the call that withdraws it. */
export type RegisterAxisStep = (step: number) => () => void;

/**
 * A layout's registry of its YAxes' steps and the coarsest of them. It starts at 0, so the server
 * and the hydrating render draw the series format's domain, and a coarser axis widens it in the
 * commit it mounts in, before the browser paints.
 *
 * @returns The coarsest registered step, or 0, and the registration.
 */
export function useAxisSteps(): readonly [number, RegisterAxisStep] {
  const [registry] = useState(() => new Map<object, number>());
  const [step, setStep] = useState(0);
  const register = useCallback(
    (value: number) => {
      const entry = {};
      registry.set(entry, value);
      setStep(coarsestAxisStep(registry.values()));
      return () => {
        registry.delete(entry);
        setStep(coarsestAxisStep(registry.values()));
      };
    },
    [registry]
  );
  return [step, register];
}

/**
 * Registers the step an axis's own format prints with its layout while the axis is mounted. An axis
 * on the series format registers none, since the domain already leaves room for it.
 *
 * @param register - The layout's registration.
 * @param format - The axis's own format, or undefined.
 */
export function useAxisStep(register: RegisterAxisStep, format: ValueFormat | undefined): void {
  const step = format === undefined ? 0 : valueTickStep(format);
  useLayoutEffect(() => (step > 0 ? register(step) : undefined), [register, step]);
}
