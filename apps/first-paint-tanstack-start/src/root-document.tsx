import { HeadContent, ScriptOnce, Scripts } from "@tanstack/react-router";

import {
  colorSchemeScriptSource,
  documentAttributes,
  LocaleProvider,
  ThemeProvider,
} from "@elmeragroup/fuse/theme";

import { colorScheme, density, theme } from "./theme";

export function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" {...documentAttributes({ theme, density })} suppressHydrationWarning>
      <head>
        <ScriptOnce>{colorSchemeScriptSource(colorScheme)}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider theme={theme} {...colorScheme} injectColorSchemeScript={false}>
          <LocaleProvider locale="nb-NO">{children}</LocaleProvider>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
