import { Head, Html, Main, NextScript } from "next/document";

import { ColorSchemeScript, documentAttributes } from "@elmeragroup/fuse/theme";

import { colorScheme, density, theme } from "../lib/theme";

export default function Document() {
  return (
    <Html lang="nb" {...documentAttributes({ theme, density })} suppressHydrationWarning>
      <Head>
        <ColorSchemeScript
          storageKey={colorScheme.storageKey}
          defaultColorScheme={colorScheme.defaultColorScheme}
          enableSystem={colorScheme.enableSystem}
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
