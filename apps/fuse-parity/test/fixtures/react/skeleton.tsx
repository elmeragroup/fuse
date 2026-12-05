import { Button } from "@elmeragroup/fuse/button";
import { Skeleton, SkeletonReveal } from "@elmeragroup/fuse/skeleton";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { SKELETON_INVOICE } from "../effect/skeleton";
import type { SkeletonFixtureOptions } from "../effect/skeleton";
import { renderIn } from "../render-in";

// React Fuse drawing the skeletons of `../effect/skeleton.ts`.

/**
 * Renders React Fuse's Skeleton and SkeletonReveal, as `mountSkeleton` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSkeletonOracle = (options: SkeletonFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div className="flex flex-col gap-4">
      <Skeleton className="h-4 w-48" />
      {options.fallback === true ? (
        <SkeletonReveal<{ readonly title: string }> data={null} reveal="together" label="Loading invoice">
          {(invoice) => <h3>{invoice.title}</h3>}
        </SkeletonReveal>
      ) : (
        <SkeletonReveal loading={options.loading} reveal="together" label="Loading invoice">
          <div className="flex w-64 flex-col gap-2">
            <h3 className="font-medium">{SKELETON_INVOICE.title}</h3>
            <p>{SKELETON_INVOICE.due}</p>
            <Button>{SKELETON_INVOICE.pay}</Button>
          </div>
        </SkeletonReveal>
      )}
    </div>,
    theme
  );
