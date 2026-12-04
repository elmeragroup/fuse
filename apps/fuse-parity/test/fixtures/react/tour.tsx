import type { ReactElement } from "react";

import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Tour, memoryTourStorage, useTour } from "@elmeragroup/fuse/tour";

import { withLocale } from "../../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { parityTip, parityTour } from "../effect/tour";
import { renderIn } from "../render-in";

// React Fuse drawing the tour of `../effect/tour.ts`.

function Starter(): ReactElement {
  const tour = useTour(parityTour);
  return (
    <button type="button" onClick={() => tour.start()}>
      Start tour
    </button>
  );
}

function TourOracle(): ReactElement {
  return (
    <Tour.Provider storage={memoryTourStorage()}>
      <div>
        <Starter />
        <Tour.Target tour={parityTour} step="usage" style={{ width: 240 }}>
          Usage card
        </Tour.Target>
        <button type="button" data-tour-step="parity.price">
          Price
        </button>
      </div>
      <Tour.Popup tour={parityTour}>
        <Tour.Header>
          <Tour.Progress />
          <Tour.Close />
        </Tour.Header>
        <Tour.Title />
        <Tour.Description />
        <Tour.Footer>
          <Tour.Skip />
          <Tour.Prev />
          <Tour.Next />
        </Tour.Footer>
      </Tour.Popup>
    </Tour.Provider>
  );
}

/**
 * Renders React Fuse's tour in en-US, as `mountTour` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderTourOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(withLocale("en-US", <TourOracle />), theme);

function TipOracle(): ReactElement {
  return (
    <Tour.Provider storage={memoryTourStorage()}>
      <div style={{ padding: 120 }}>
        <Tour.Beacon tour={parityTip} />
      </div>
      <Tour.Popup tour={parityTip} modal="trap-focus">
        <Tour.Spotlight />
        <Tour.Ring />
        <Tour.Close />
        <Tour.Title />
        <Tour.Next />
      </Tour.Popup>
    </Tour.Provider>
  );
}

/**
 * Renders React Fuse's tip in en-US, as `mountTourTip` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderTourTipOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(withLocale("en-US", <TipOracle />), theme);
