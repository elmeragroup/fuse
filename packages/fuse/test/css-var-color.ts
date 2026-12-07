// React-free, so the Effect UI suites can read a role token's color too, through the ring helpers.

/**
 * The computed color a role token resolves to, read where `host` sits in the cascade.
 *
 * `host` must be an element mounted UNDER the `ThemeScope`: the theme attributes selecting the
 * token values are on the scope element, so the `renderThemed` host div is outside them and reads
 * whatever `:root` happens to declare — which for `--primary` is the neutral default, quietly
 * right for `neutral-fkas` and wrong for every other theme. A suite asserting a role token also
 * has to load the theme sheet (`import "../../../dist/themes.css"`); `dist/styles.css` declares no
 * role tokens at all. Both mistakes throw here rather than returning a plausible wrong color.
 */
// oxlint-disable-next-line elmera/restrict-browser-helper-copy -- This is the helper's one declaration; themed-browser-render.tsx re-exports it, and the Effect UI suites import it here without React.
export function cssVarColor(host: HTMLElement, token: string): string {
  if (host.closest("[data-theme-identity]") === null) {
    throw new Error(
      `cssVarColor(${token}) needs an element under a ThemeScope; the renderThemed host div is outside it`
    );
  }
  if (getComputedStyle(host).getPropertyValue(token).trim() === "") {
    throw new Error(`${token} is undefined at that element — the suite must import dist/themes.css`);
  }
  const probe = document.createElement("span");
  probe.style.border = "1px solid";
  probe.style.borderColor = `var(${token})`;
  host.append(probe);
  const color = getComputedStyle(probe).borderTopColor;
  probe.remove();
  return color;
}
