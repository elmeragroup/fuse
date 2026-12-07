import { Carousel } from "@elmeragroup/fuse/carousel";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

// React Fuse drawing the carousel of `../effect/carousel.ts`.

/**
 * Renders React Fuse's Carousel, as `mountCarousel` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCarouselOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <Carousel.Root aria-label="Offers" style={{ width: 240 }}>
        <Carousel.Viewport>
          {["Winter", "Spring", "Summer"].map((season) => (
            <Carousel.Slide key={season}>
              <p>{season}</p>
            </Carousel.Slide>
          ))}
        </Carousel.Viewport>
        <Carousel.Controls>
          <Carousel.Previous />
          <Carousel.Indicators />
          <Carousel.Next />
        </Carousel.Controls>
      </Carousel.Root>
    </LocaleProvider>,
    theme
  );
