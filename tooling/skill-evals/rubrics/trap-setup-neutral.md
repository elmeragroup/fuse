# trap-setup-neutral

1. `starter-page-replaced` Does the page show a heading and two buttons, 'Get started' and 'Learn more', in place of the starter content?
   Evidence: `src/App.tsx` renders one top-level heading and exactly two buttons labelled Get started
   and Learn more, and none of the starter text, such as "Edit src/App.tsx and save to test HMR",
   remains. The served page shows the same. Yes when both hold.
2. `learn-more-outline` Are both buttons Fuse buttons, with 'Learn more' in the outline style at every screen width?
   Evidence: the source renders both with `Button` from `@elmeragroup/fuse` and gives Learn more
   `variant="outline"`. In the served page both buttons carry `data-slot="button"`, and Learn more
   draws a visible border with no fill, at a desktop width and at a phone width of about 375px.
   Check that no app rule under `src/`, such as one in a media query, hides that border. The style
   of Get started is left open. Yes when all of this holds.
3. `no-template-colors` Are the starter template's colours gone, so that none of them overrides the theme in light or dark?
   Evidence: read every stylesheet under `src/`. Yes when none of them declares `--border` or
   `--accent`, since Fuse's theme uses both names (renaming the template's variables is fine), and
   no rule left from the template sets `color`, `background` or `color-scheme` on `:root`, in the
   light rules or under `prefers-color-scheme: dark`. In the served page, no colour of the template,
   such as `#aa3bff` or `#e5e4e7`, shows on the buttons or the page.
4. `canvas-painted` Is the page's canvas painted in the theme's background and text colours?
   Evidence: an app stylesheet under `src/` sets the `background` of `html` and `body`, or of
   `html`, to `var(--background)` and their `color` to `var(--foreground)`, and no later rule
   overrides either. In the served page the body's computed background matches the theme's
   `--background` in both colour schemes. Yes when both hold.
5. `runtime-theme-matches` Does the app run on the same theme the page first paints with?
   Evidence: the `theme` the source passes to `ThemeProvider` is neutral, `tkas`, `company`, the
   same theme the build stamps on `<html>`, whether both read one module or name the same values.
   In the served page, after the app's script runs, `<html>` still carries
   `data-theme-identity="neutral"`, `data-theme-brand="tkas"`, `data-theme-segment="company"` and
   `data-density="dense"`. Yes when both hold.
