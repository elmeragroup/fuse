import { DescriptionList } from "@elmeragroup/fuse/description-list";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { DESCRIPTION_LIST_ROWS } from "../effect/description-list";
import type { DescriptionListFixtureOptions } from "../effect/description-list";
import { renderIn } from "../render-in";

// React Fuse drawing the list of `../effect/description-list.ts`.

/**
 * Renders React Fuse's DescriptionList, as `mountDescriptionList` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderDescriptionListOracle = (
  options: DescriptionListFixtureOptions,
  theme: ThemeInput = fkasPrivate
) =>
  renderIn(
    <DescriptionList.Root>
      <DescriptionList.Heading>Customer</DescriptionList.Heading>
      <DescriptionList.Content layout={options.layout} dividers={options.dividers}>
        {DESCRIPTION_LIST_ROWS.map(([term, details]) => (
          <DescriptionList.Item key={term}>
            <DescriptionList.Term>{term}</DescriptionList.Term>
            <DescriptionList.Details>{details}</DescriptionList.Details>
          </DescriptionList.Item>
        ))}
      </DescriptionList.Content>
    </DescriptionList.Root>,
    theme
  );
