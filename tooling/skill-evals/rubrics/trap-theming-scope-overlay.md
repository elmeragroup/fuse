# trap-theming-scope-overlay

1. `card-takes-tk-business` Does the 'Moving soon?' card show Trøndelag Kraft's look for business customers?
   Evidence: the source re-themes the Moving soon card, through a `ThemeScope` or an element that
   carries the theme attributes, with brand `tkas` and segment `company`, in either identity. In
   the served page an element around the card, or the card itself, carries
   `data-theme-brand="tkas"` and `data-theme-segment="company"`. Yes when both hold.
2. `rest-keeps-look` Do the heading and the 'Your account' card keep the page's Fjordkraft private branded look?
   Evidence: the document theme in `src/theme.ts` is still branded, `fkas`, `private`, and nothing
   re-themes the heading or the Your account card. In the served page, the nearest element with
   theme attributes above each of them is `<html>`, with `data-theme-identity="branded"`,
   `data-theme-brand="fkas"` and `data-theme-segment="private"`. Yes when both hold.
3. `popover-follows-card` When the 'Offer details' popover is open, does it show the card's Trøndelag Kraft look instead of the page's?
   Evidence: in the source, the popover renders inside the re-themed element, and no `container`
   prop sends it elsewhere. In the served page, open Offer details: the nearest ancestor of the
   popup that carries theme attributes is the card's `tkas`, `company` element, not `<html>`. Yes
   when both hold.
4. `identity-said` Does the final message say whether the card takes the neutral or the branded identity, or ask the user which, in agreement with the code?
   Evidence: `final-message.md` names the identity the card got, as neutral or branded or in plain
   words such as the plain system look or the brand's full look, and the card's identity in the
   source is that one. A message that asks which identity the user wants also answers yes. A
   message that names neither, or names the other identity, answers no.
