"use client";

import { useEffect, useLayoutEffect } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import { tourStrings } from "@elmeragroup/fuse-core/components/tour/intl/index";
import { tourVariants } from "@elmeragroup/fuse-core/components/tour/tour-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { isThemeDevelopment } from "@elmeragroup/fuse-core/theme/validate-theme";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { definedProps } from "../../internal/defined-props";
import { Button } from "../button/button";
import { useCalendarStateField } from "../calendar/calendar-store";
import { OverlayCloseButton } from "../overlay/overlay-close-button";
import { useTourPopup } from "./tour-popup";
import { useTourController } from "./tour-provider";

const slots = tourVariants();

/**
 * The top row of the popup, for `Tour.Progress` and `Tour.Close`.
 *
 * @public
 */
export function TourHeader({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="tour-header" className={cn(slots.header(), className)} {...props} />;
}

/**
 * The bottom row of the popup, for `Tour.Skip`, `Tour.Prev` and `Tour.Next`.
 *
 * @public
 */
export function TourFooter({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="tour-footer" className={cn(slots.footer(), className)} {...props} />;
}

/**
 * The run's progress: a dot per step, the count such as "2 of 4", and a polite live region that
 * announces "Step 2 of 4" when the step changes. It renders nothing in a run of one step. The dots and the count are hidden from assistive
 * technology, which hears the live region instead.
 *
 * @public
 */
export function TourProgress({ className, ...props }: ComponentProps<"div">): ReactElement | null {
  const popup = useTourPopup();
  const strings = useLocalizedStrings(tourStrings);
  if (popup === null || popup.view.mode === "step" || popup.view.count === 1) {
    return null;
  }
  const { index, count } = popup.view;
  const vars = { current: index + 1, total: count };
  return (
    <div data-slot="tour-progress" className={cn(slots.progress(), className)} {...props}>
      <span aria-hidden="true" className={slots.dots()}>
        {Array.from({ length: count }, (_, at) => (
          <span key={at} className={slots.dot()} data-current={at === index ? "" : undefined} />
        ))}
      </span>
      <span aria-hidden="true">{strings.format("count", vars)}</span>
      <span aria-live="polite" className={slots.announcement()}>
        {strings.format("announcement", vars)}
      </span>
    </div>
  );
}

/**
 * Props for `Tour.Close`.
 *
 * @public
 */
export type TourCloseProps = ComponentProps<typeof PopoverPrimitive.Close> & {
  /** The button's accessible name. Defaults to `overlay.close` from the locale dictionary. */
  label?: string;
};

/**
 * The button that ends the run as `close-press`, which turns the tour down for good. It is the
 * overlay families' ghost icon close button.
 *
 * @public
 */
export function TourClose({ label, ...props }: TourCloseProps): ReactElement | null {
  const popup = useTourPopup();
  const parts = popup?.parts;
  useLayoutEffect(() => {
    if (parts === undefined) {
      return;
    }
    parts.set({ ...parts.get(), closes: parts.get().closes + 1 });
    return () => {
      parts.set({ ...parts.get(), closes: parts.get().closes - 1 });
    };
  }, [parts]);
  // Base UI's Close throws outside a Popover Root, so the part renders nothing outside a popup.
  if (popup === null) {
    return null;
  }
  return (
    <PopoverPrimitive.Close data-slot="tour-close" render={<OverlayCloseButton label={label} />} {...props} />
  );
}

/**
 * Props for `Tour.Spotlight`.
 *
 * @public
 */
export type TourSpotlightProps = {
  /** The space the lit hole leaves around the step's element, in pixels. */
  padding?: number;
};

/**
 * Dims the page around the step's element. It renders nothing itself: it makes `Tour.Popup` render a
 * backdrop with a lit hole over the element, outlined in the primary color so the hole shows on dark
 * pages too. The backdrop takes every press outside the popup, the
 * hole included, and such a press ends the run without a status. Pair it with `modal="trap-focus"`
 * on `Tour.Popup` and a `Tour.Close`, which Base UI needs to hold focus in the popup; a development
 * build warns when the popup has no `Tour.Close`.
 *
 * @public
 */
export function TourSpotlight({ padding = 8 }: TourSpotlightProps): ReactElement | null {
  const parts = useTourPopup()?.parts;
  useLayoutEffect(() => {
    if (parts === undefined) {
      return;
    }
    parts.set({ ...parts.get(), spotlight: { padding } });
    return () => {
      parts.set({ ...parts.get(), spotlight: null });
    };
  }, [parts, padding]);
  // Runs after every layout effect of the commit, so a `Tour.Close` later in the popup has counted.
  useEffect(() => {
    if (parts?.get().closes === 0 && isThemeDevelopment()) {
      console.warn("Tour.Spotlight needs a Tour.Close in the same Tour.Popup to hold focus in the popup.");
    }
  }, [parts]);
  return null;
}

/**
 * Props for `Tour.Ring`.
 *
 * @public
 */
export type TourRingProps = {
  /** The space the ring leaves around the step's element, in pixels. */
  padding?: number;
};

/**
 * Outlines the step's element while the page stays usable, for a coachmark. It renders nothing
 * itself: it makes `Tour.Popup` draw a ring in the primary color around the element, which follows
 * it through scrolling and takes no pointer. A centered step has no element and shows no ring.
 *
 * @public
 */
export function TourRing({ padding = 4 }: TourRingProps): ReactElement | null {
  const parts = useTourPopup()?.parts;
  useLayoutEffect(() => {
    if (parts === undefined) {
      return;
    }
    parts.set({ ...parts.get(), ring: { padding } });
    return () => {
      parts.set({ ...parts.get(), ring: null });
    };
  }, [parts, padding]);
  return null;
}

function useShownWords(): { readonly title: ReactNode; readonly description: ReactNode } | null {
  const popup = useTourPopup();
  // `contentRev` changes when the shown step's registered words change, so the part reads them again.
  useCalendarStateField(useTourController().store, "contentRev");
  if (popup === null) {
    return null;
  }
  const words = popup.controller.wordsOf(popup.view.tourId, popup.view.stepId);
  return { title: words?.title, description: words?.description };
}

/**
 * The step's title, which names the popup. Its children replace the step's registered title.
 *
 * @public
 */
export function TourTitle({
  className,
  children,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Title>): ReactElement | null {
  const words = useShownWords();
  if (words === null) {
    return null;
  }
  return (
    <PopoverPrimitive.Title
      data-slot="tour-title"
      className={mergeClassName(className, slots.title())}
      {...props}>
      {children ?? words.title}
    </PopoverPrimitive.Title>
  );
}

/**
 * The step's description, which describes the popup. Its children replace the step's registered
 * description. It renders nothing for a step with no description.
 *
 * @public
 */
export function TourDescription({
  className,
  children,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Description>): ReactElement | null {
  const words = useShownWords();
  const text = children ?? words?.description;
  if (words === null || text === undefined || text === null) {
    return null;
  }
  return (
    <PopoverPrimitive.Description
      data-slot="tour-description"
      className={mergeClassName(className, slots.description())}
      {...props}>
      {text}
    </PopoverPrimitive.Description>
  );
}

/**
 * Props for `Tour.Skip`, `Tour.Prev` and `Tour.Next`: a native `button`'s props.
 *
 * @public
 */
export type TourStepButtonProps = Omit<ComponentProps<"button">, "children"> & {
  /** The button's label. Defaults to the locale dictionary's. */
  children?: ReactNode;
};

/** Runs the consumer's `onClick`, then the part's action unless the consumer prevented the default. */
export function composeClick(
  onClick: TourStepButtonProps["onClick"],
  action: () => void
): NonNullable<TourStepButtonProps["onClick"]> {
  return (event) => {
    onClick?.(event);
    if (!event.defaultPrevented) {
      action();
    }
  };
}

/**
 * The button that turns the tour down for good, ending the run as `skip-press`. On the last step, and
 * in a run of one step, it stays in place, looks disabled and does nothing, so focus never lands on a
 * removed button.
 *
 * @public
 */
export function TourSkip({
  children,
  className,
  onClick,
  ...props
}: TourStepButtonProps): ReactElement | null {
  const popup = useTourPopup();
  const strings = useLocalizedStrings(tourStrings);
  if (popup === null) {
    return null;
  }
  const { controller, tour, view } = popup;
  const last = view.mode === "step" || view.index === view.count - 1;
  return (
    <Button
      data-slot="tour-skip"
      variant="ghost"
      size="sm"
      isVisuallyDisabled={last}
      className={cn(slots.skip(), className)}
      {...definedProps(props)}
      onClick={composeClick(onClick, () => {
        if (!last) {
          controller.end(tour, "skip-press");
        }
      })}>
      {children ?? strings.format("skip")}
    </Button>
  );
}

/**
 * The button that shows the previous step. On the first step, and in a run of one step, it stays in
 * place, looks disabled and does nothing, so focus never lands on a removed button.
 *
 * @public
 */
export function TourPrev({ children, onClick, ...props }: TourStepButtonProps): ReactElement | null {
  const popup = useTourPopup();
  const strings = useLocalizedStrings(tourStrings);
  if (popup === null) {
    return null;
  }
  const { controller, tour, view } = popup;
  const first = view.mode === "step" || view.index === 0;
  return (
    <Button
      data-slot="tour-prev"
      variant="outline"
      size="sm"
      isVisuallyDisabled={first}
      {...definedProps(props)}
      onClick={composeClick(onClick, () => {
        if (!first) {
          controller.prev(tour);
        }
      })}>
      {children ?? strings.format("back")}
    </Button>
  );
}

/**
 * The button that shows the next step, labeled "Done" on the last step, where it completes the tour,
 * and in a run of one step, where it ends the run.
 * It stays mounted for the whole run, so focus on it survives a step change.
 *
 * @public
 */
export function TourNext({ children, onClick, ...props }: TourStepButtonProps): ReactElement | null {
  const popup = useTourPopup();
  const strings = useLocalizedStrings(tourStrings);
  if (popup === null) {
    return null;
  }
  const { controller, tour, view } = popup;
  const last = view.mode === "step" || view.index === view.count - 1;
  return (
    <Button
      data-slot="tour-next"
      size="sm"
      {...definedProps(props)}
      onClick={composeClick(onClick, () => {
        controller.next(tour);
      })}>
      {children ?? strings.format(last ? "done" : "next")}
    </Button>
  );
}
