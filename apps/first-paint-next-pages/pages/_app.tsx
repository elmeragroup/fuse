import type { AppProps } from "next/app";

import { LocaleProvider, ThemeProvider } from "@elmeragroup/fuse/theme";

import { colorScheme, theme } from "../lib/theme";
import "../styles/canvas.css";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <ThemeProvider
      theme={theme}
      storageKey={colorScheme.storageKey}
      defaultColorScheme={colorScheme.defaultColorScheme}
      enableSystem={colorScheme.enableSystem}
      injectColorSchemeScript={false}>
      <LocaleProvider locale="nb-NO">
        <Component {...pageProps} />
      </LocaleProvider>
    </ThemeProvider>
  );
}
