import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import {
  ColorSchemeScript,
  documentAttributes,
  LocaleProvider,
  ThemeProvider,
} from "@elmeragroup/fuse/theme";

import canvas from "./canvas.css?url";
import { colorScheme, density, theme } from "./theme";

export function links() {
  return [{ rel: "stylesheet", href: canvas }];
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" {...documentAttributes({ theme, density })} suppressHydrationWarning>
      <head>
        <ColorSchemeScript
          storageKey={colorScheme.storageKey}
          defaultColorScheme={colorScheme.defaultColorScheme}
          enableSystem={colorScheme.enableSystem}
        />
        <Meta />
        <Links />
      </head>
      <body>
        <ThemeProvider
          theme={theme}
          storageKey={colorScheme.storageKey}
          defaultColorScheme={colorScheme.defaultColorScheme}
          enableSystem={colorScheme.enableSystem}
          injectColorSchemeScript={false}>
          <LocaleProvider locale="nb-NO">{children}</LocaleProvider>
        </ThemeProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}
