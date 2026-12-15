/**
 * ColorSchemeScript is adapted from next-themes (https://github.com/pacocoursey/next-themes).
 *
 * MIT License
 * Copyright (c) 2022 Paco Coursey
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import type { FunctionComponent, ReactNode, ScriptHTMLAttributes } from "react";

import {
  colorSchemeScriptSource,
  injectedColorSchemeScriptSource,
} from "@elmeragroup/fuse-core/dom/color-scheme-script";

import {
  DEFAULT_COLOR_SCHEME,
  DEFAULT_COLOR_SCHEME_STORAGE_KEY,
  DEFAULT_ENABLE_SYSTEM,
} from "./color-scheme";
import type { ColorSchemeScriptElementProps, ColorSchemeScriptProps } from "./color-scheme";

export { colorSchemeScriptSource, injectedColorSchemeScriptSource };

type ColorSchemeScriptPassthrough = {
  nonce: string | undefined;
  passthrough: ColorSchemeScriptElementProps;
};

type IncomingColorSchemeScriptProps = ColorSchemeScriptElementProps & {
  type?: ScriptHTMLAttributes<HTMLScriptElement>["type"];
  src?: ScriptHTMLAttributes<HTMLScriptElement>["src"];
  children?: ReactNode;
  dangerouslySetInnerHTML?: ScriptHTMLAttributes<HTMLScriptElement>["dangerouslySetInnerHTML"];
};

function scriptPassthroughProps(
  scriptProps: IncomingColorSchemeScriptProps | undefined
): ColorSchemeScriptPassthrough {
  if (scriptProps === undefined) {
    return { nonce: undefined, passthrough: {} };
  }

  const {
    type: _type,
    src: _src,
    children: _children,
    dangerouslySetInnerHTML: _dangerouslySetInnerHTML,
    nonce: scriptNonce,
    ...passthrough
  } = scriptProps;
  void _type;
  void _src;
  void _children;
  void _dangerouslySetInnerHTML;

  return { nonce: scriptNonce, passthrough };
}

function ColorSchemeScriptMarkup({
  nonce,
  scriptProps,
  source,
}: ColorSchemeScriptProps & { source: string }) {
  const { nonce: scriptNonce, passthrough } = scriptPassthroughProps(scriptProps);

  return (
    <script
      {...passthrough}
      nonce={nonce ?? scriptNonce}
      dangerouslySetInnerHTML={{
        __html: source,
      }}
    />
  );
}

/**
 * The inline script that sets the document's color scheme before first paint. It writes `"light"`
 * or `"dark"` to `data-theme` on `<html>` from `forcedColorScheme`, the stored preference or
 * `defaultColorScheme`, in that order; see `ColorSchemeOptions` for the rule of each. Render it in
 * `<head>`, before any content that paints, and pass it the same color scheme options as
 * `ThemeProvider`. It must be in the HTML the server sends, because React does not run a script
 * it creates on the client. A server component can render it. For a host that writes its own
 * HTML, `colorSchemeScriptSource` returns the same script as a string.
 */
export const ColorSchemeScript: FunctionComponent<ColorSchemeScriptProps> = ({
  storageKey = DEFAULT_COLOR_SCHEME_STORAGE_KEY,
  defaultColorScheme = DEFAULT_COLOR_SCHEME,
  enableSystem = DEFAULT_ENABLE_SYSTEM,
  forcedColorScheme,
  nonce,
  scriptProps,
}) => (
  <ColorSchemeScriptMarkup
    nonce={nonce}
    scriptProps={scriptProps}
    source={colorSchemeScriptSource({
      storageKey,
      defaultColorScheme,
      enableSystem,
      forcedColorScheme,
    })}
  />
);

export function InjectedColorSchemeScript({
  storageKey = DEFAULT_COLOR_SCHEME_STORAGE_KEY,
  defaultColorScheme = DEFAULT_COLOR_SCHEME,
  enableSystem = DEFAULT_ENABLE_SYSTEM,
  forcedColorScheme,
  nonce,
  scriptProps,
}: ColorSchemeScriptProps) {
  return (
    <ColorSchemeScriptMarkup
      nonce={nonce}
      scriptProps={scriptProps}
      source={injectedColorSchemeScriptSource({
        storageKey,
        defaultColorScheme,
        enableSystem,
        forcedColorScheme,
      })}
    />
  );
}
