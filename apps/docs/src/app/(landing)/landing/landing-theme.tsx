"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactElement, ReactNode } from "react";

import { useParams, useSearchParams } from "next/navigation";
import { flushSync } from "react-dom";

import * as CssColor from "@elmeragroup/color/css-color";
import * as Hex from "@elmeragroup/color/hex";
import type * as Srgb from "@elmeragroup/color/srgb";
import {
  coerceTheme,
  LocaleProvider,
  ThemeProvider,
  themeSlug,
  useColorScheme,
} from "@elmeragroup/fuse/theme";
import type {
  BrandCode,
  ColorScheme,
  ThemeInput,
  ThemeSegment,
  ThemeIdentity,
} from "@elmeragroup/fuse/theme";

import { DOCUMENT_COLOR_SCHEME, OPENING_THEME } from "../../../lib/theme";
import { THEME_QUERY } from "../../../lib/theme-address";
import { parseThemeParam, parseThemeSearch, sameTheme } from "./landing-theme-defaults";
import { themeAnnouncement } from "./theme-picker/theme-options";

/** Where a re-theme was triggered, so the reveal can grow out of the finger or cursor. */
type RevealOrigin = { x: number; y: number };

/** The axes one control moves; the rest keep their values. */
export type ThemeChange = {
  readonly identity?: ThemeIdentity;
  readonly brand?: BrandCode;
  readonly segment?: ThemeSegment;
};

type LandingThemeValue = {
  /** The theme the document wears, and the hero window's side through its identity. */
  theme: ThemeInput;
  /**
   * Moves one or more axes under the circle reveal and announces the result. A brand pinned to one
   * segment drags the segment along through `coerceTheme`.
   */
  changeTheme: (change: ThemeChange) => void;
  changeColorScheme: (scheme: ColorScheme) => void;
  colorScheme: ColorScheme;
};

/** The media query every landing animation defers to. */
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * A computed colour as sRGB, or undefined when the colour parser does not take it. The
 * status bar and the heat ramps both read the browser's resolved colours through it.
 */
export function computedSrgb(value: string): Srgb.Srgb | undefined {
  const parsed = CssColor.parse(value.trim());
  return parsed._tag === "err" ? undefined : CssColor.toSrgb(parsed.value);
}

const LandingThemeContext = createContext<LandingThemeValue | undefined>(undefined);

const REVEAL_MS = 560;
const REVEAL_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * Runs a DOM-changing update under a circular view-transition reveal centred on the press or
 * the focused control that triggered it.
 *
 * A re-theme is rare and deliberate, so it earns a longer, explanatory animation than a
 * control would. Reduced motion and browsers without view transitions get the instant swap.
 *
 * Only the old page is captured. A captured root takes no presses, so capturing the new page too
 * would lose a pick made during the reveal and close the picker around it.
 */
function revealUpdate(update: () => void): void {
  const reduce = window.matchMedia(REDUCED_MOTION).matches;
  if (!("startViewTransition" in document) || reduce) {
    update();
    return;
  }
  const { x, y } = resolveOrigin();
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  root.style.viewTransitionName = "root";
  const transition = document.startViewTransition(() => {
    flushSync(update);
    root.style.viewTransitionName = "none";
  });
  void transition.ready.then(() => {
    const origin = `${x}px ${y}px`;
    root.animate(
      { "--landing-reveal": ["0px", `${radius}px`], "--landing-reveal-origin": [origin, origin] },
      {
        duration: REVEAL_MS,
        easing: REVEAL_EASE,
        // The snapshot outlives the animation by a frame, and must not close over the page again.
        fill: "forwards",
        pseudoElement: "::view-transition-old(root)",
      }
    );
  });
}

type LandingThemeProviderProps = {
  children: ReactNode;
};

/**
 * The theme the route prerenders: the shared address's theme on the route `proxy.ts` rewrites
 * `/?theme=<slug>` to, or `OPENING_THEME` on `/`.
 */
function useRouteTheme(): ThemeInput {
  const { theme } = useParams<{ theme?: string }>();
  return parseThemeParam(theme);
}

/**
 * Owns the landing's theme and colour scheme. It writes only the `data-theme-*` attributes:
 * `data-density` stays as the layout stamped it from `OPENING_THEME`, so the page keeps its
 * comfortable metrics in either identity. Hosts own density (AGENTS.md), and a density change would
 * reflow the whole page under the visitor's cursor. The hero window's Dashboard is dense on its
 * own demo stage.
 */
export function LandingThemeProvider({ children }: LandingThemeProviderProps): ReactElement {
  const [theme, setTheme] = useState<ThemeInput>(useRouteTheme());
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );

  return (
    <ThemeProvider
      theme={theme}
      storageKey={DOCUMENT_COLOR_SCHEME.storageKey}
      defaultColorScheme={DOCUMENT_COLOR_SCHEME.defaultColorScheme}
      enableSystem={DOCUMENT_COLOR_SCHEME.enableSystem}
      injectColorSchemeScript={false}>
      <LocaleProvider locale="en-US">
        <LandingThemeState theme={theme} setTheme={setTheme}>
          {children}
        </LandingThemeState>
        {/* The prerender has no address to read, and the route already names its theme, so the
            reader starts once the page has hydrated. */}
        {hydrated ? <ThemeQuery onChange={setTheme} /> : null}
      </LocaleProvider>
    </ThemeProvider>
  );
}

function subscribeNever(): () => void {
  return () => undefined;
}

/**
 * Moves the theme with the address bar. Next keeps client state across a navigation that changes
 * only the query, and Back restores a picked entry with the page props it was first rendered with.
 * So the landing wears whatever `?theme=` the address bar moves to, through Back or Forward. A
 * pick's own `replaceState` moves it to the theme already worn, and remounts nothing.
 * `parseThemeSearch` reads every value, so a repeated `theme` opens on the default here as it does
 * on a fresh load. The comparison covers every value, so a second `theme` added after an unchanged
 * first still counts as a change. A layout effect applies the change before the browser paints the
 * new address.
 */
function ThemeQuery({ onChange }: { onChange: (theme: ThemeInput) => void }): null {
  const params = useSearchParams();
  const seenQuery = useRef(JSON.stringify(params.getAll(THEME_QUERY)));
  useLayoutEffect(() => {
    const query = JSON.stringify(params.getAll(THEME_QUERY));
    if (seenQuery.current === query) {
      return;
    }
    seenQuery.current = query;
    onChange(parseThemeSearch(params));
  }, [params, onChange]);
  return null;
}

type LandingThemeStateProps = {
  theme: ThemeInput;
  setTheme: (theme: ThemeInput) => void;
  children: ReactNode;
};

function LandingThemeState({ theme, setTheme, children }: LandingThemeStateProps): ReactElement {
  const { colorScheme, resolvedColorScheme, setColorScheme } = useColorScheme();
  const [announcement, setAnnouncement] = useState("");

  const changeTheme = useCallback(
    (change: ThemeChange) => {
      const next = coerceTheme({ ...theme, ...change });
      if (next === null || sameTheme(next, theme)) {
        return;
      }
      revealUpdate(() => {
        setTheme(next);
        setAnnouncement(themeAnnouncement(next, colorScheme));
      });
    },
    [theme, setTheme, colorScheme]
  );

  const changeColorScheme = useCallback(
    (next: ColorScheme) => {
      if (next === colorScheme) {
        return;
      }
      revealUpdate(() => {
        setColorScheme(next);
        setAnnouncement(themeAnnouncement(theme, next));
      });
    },
    [theme, colorScheme, setColorScheme]
  );

  usePointerOrigin();
  useStatusBarColor(theme, resolvedColorScheme);
  useThemeQuery(theme);

  const value = useMemo(
    (): LandingThemeValue => ({
      theme,
      changeTheme,
      changeColorScheme,
      colorScheme,
    }),
    [theme, changeTheme, changeColorScheme, colorScheme]
  );

  return (
    <LandingThemeContext.Provider value={value}>
      {children}
      {/* `role="status"` is polite already; the explicit attribute is what a modal's hiding
          exempts, so the phone's Sheet leaves the announcements audible. */}
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </LandingThemeContext.Provider>
  );
}

/**
 * Mirrors the theme in the address bar, so a visitor can share what they are looking at. It
 * replaces the entry rather than pushing one, so Back leaves the page instead of stepping through
 * every pick, and it keeps every other parameter. The opening theme drops the
 * parameter, so the plain address stays plain.
 */
function useThemeQuery(theme: ThemeInput): void {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (sameTheme(theme, OPENING_THEME)) {
      url.searchParams.delete(THEME_QUERY);
    } else {
      url.searchParams.set(THEME_QUERY, themeSlug(theme));
    }
    if (url.href !== window.location.href) {
      // No state of its own: Next then copies its router state into the entry and moves
      // `useSearchParams` to the new address, so Back to this entry restores the picked theme.
      // Handing over `window.history.state` would carry Next's marker and skip that sync.
      // Next's patched `replaceState` runs that sync as a router restore whenever a call names a
      // URL and its state carries neither `__NA` nor `_N`:
      // https://github.com/vercel/next.js/blob/v16.5.0/packages/next/src/client/components/app-router.tsx#L403-L419
      // The router's action queue then discards any navigation still loading its route:
      // https://github.com/vercel/next.js/blob/v16.5.0/packages/next/src/client/components/app-router-instance.ts#L197-L218
      // A pick would cancel a client navigation (#1046), so every landing link is a plain anchor
      // and the landing palette opens other pages with `location.assign`. A pick leaves a
      // document load alone. Lint keeps `next/link` off the landing.
      window.history.replaceState(null, "", url);
    }
  }, [theme]);
}

/**
 * Points both `theme-color` tags at the live `--background`, so the phone's status bar and
 * browser chrome match the top of the page in whichever brand and scheme it wears.
 */
function useStatusBarColor(theme: ThemeInput, scheme: string | undefined): void {
  useEffect(() => {
    // ThemeProvider stamps <html> in an insertion effect, which runs before this one, so the
    // body already wears the new theme here.
    const srgb = computedSrgb(window.getComputedStyle(document.body).backgroundColor);
    if (srgb === undefined) {
      return;
    }
    const hex = Hex.formatOpaque(srgb);
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = hex;
    }
  }, [theme, scheme]);
}

export function useLandingTheme(): LandingThemeValue {
  const value = use(LandingThemeContext);
  if (value === undefined) {
    throw new Error("useLandingTheme must be used within LandingThemeProvider");
  }
  return value;
}

let lastPointer: (RevealOrigin & { at: number }) | undefined;

/**
 * Records where each press lands, so a re-theme can grow from it. Capture phase, so the
 * coordinates exist before any control's own handler runs; a key press clears them so a
 * keyboard change grows from the focused control instead.
 */
function usePointerOrigin(): void {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      lastPointer = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    };
    const key = () => {
      lastPointer = undefined;
    };
    window.addEventListener("pointerdown", press, { capture: true, passive: true });
    window.addEventListener("keydown", key, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", press, { capture: true });
      window.removeEventListener("keydown", key, { capture: true });
    };
  }, []);
}

/**
 * Where the reveal grows from: the finger or cursor that just pressed, or the centre of the
 * focused control when the change came from the keyboard.
 */
function resolveOrigin(): RevealOrigin {
  if (lastPointer !== undefined && performance.now() - lastPointer.at < 1500) {
    return lastPointer;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) {
    const rect = active.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 3 };
}
