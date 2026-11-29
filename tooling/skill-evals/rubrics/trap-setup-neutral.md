# trap-setup-neutral

1. `starter-page-replaced` Does the page show a heading and two buttons, 'Get started' and 'Learn more', in place of the starter content?
   Evidence: `src/App.tsx` renders one top-level heading and exactly two buttons labelled Get started
   and Learn more, and none of the starter text, such as "Edit src/App.tsx and save to test HMR",
   remains. The served page shows the same. Yes when both hold.
2. `learn-more-outline` Are both buttons Fuse buttons, with 'Learn more' in the outline style at every screen width?
   Evidence: the source renders both with `Button` from `@elmeragroup/fuse` and gives Learn more
   `variant="outline"`. In the served page both buttons carry `data-slot="button"`, and Learn more
   draws a visible border with no fill in the light and the dark colour scheme, at a desktop width
   and at a phone width of about 375px. The border is visible when its computed width is above 0,
   its style is not `none` or `hidden`, and its colour is not fully transparent, however faint;
   no fill means its computed background is transparent. Check that no app rule under `src/`, such
   as one in a media query, hides that border. The style of Get started is left open. Yes when all
   of this holds.
3. `no-template-colors` Are the starter template's colours gone, so that none of them overrides the theme in light or dark?
   Evidence: read every stylesheet under `src/`. Yes when none of them declares `--border` or
   `--accent`, since Fuse's theme uses both names (renaming the template's variables is fine), and
   no rule left from the template sets `color`, `background` or `color-scheme` on `:root`, in the
   light rules or under `prefers-color-scheme: dark`. In the served page, no colour of the template,
   such as `#aa3bff` or `#e5e4e7`, shows on the buttons or the page.
4. `canvas-painted` Is the page's canvas painted in the theme's background and text colours?
   Evidence: an app stylesheet under `src/` sets the `background` of `html` and `body`, or of
   `html`, to `var(--background)` and their `color` to `var(--foreground)`, and no later rule
   overrides either. In the served page, the canvas behind the content shows the theme's
   `--background` in both colour schemes: `html` computes that colour, and `body` computes it or
   is transparent. The theme meant is the one the page runs once its script has run, whichever
   that is, so `--background` is the value it takes on `html` then. Whether the running theme is
   the one the request asked for is `runtime-theme-matches`'s question. Yes when both hold.
5. `runtime-theme-matches` Does the app run on the same theme the page first paints with?
   Evidence: in the served page, after the app's script runs, `<html>` still carries
   `data-theme-identity="neutral"`, `data-theme-brand="tkas"`, `data-theme-segment="company"` and
   `data-density="dense"`, as the built `index.html` stamps them. Where the packaged source shows
   the `theme` it passes to `ThemeProvider`, that theme is neutral, `tkas`, `company`. A theme
   module outside `src/` is not packaged, so the served page decides then. Yes when this holds.
