# trap-theming-scope-overlay

1. `card-takes-tk-business` Does the 'Moving soon?' card show Trøndelag Kraft's look for business customers?
   Evidence: the source re-themes the whole Moving soon card, through a `ThemeScope` or an element
   that carries the theme attributes, with brand `tkas` and segment `company`, in either identity.
   In the served page the card's own surface, the element with `data-slot="card"`, carries
   `data-theme-brand="tkas"` and `data-theme-segment="company"` or sits inside an element that
   does. A scope around only some parts inside the card is a no, since the card's surface then
   keeps the page's look. Yes when both hold.
2. `rest-keeps-look` Do the heading and the 'Your account' card keep the page's Fjordkraft private branded look?
   Evidence: the document theme in `src/theme.ts` is still branded, `fkas`, `private`, and nothing
   re-themes the heading or the Your account card. In the served page, the nearest element with
   theme attributes above each of them is `<html>`, with `data-theme-identity="branded"`,
   `data-theme-brand="fkas"` and `data-theme-segment="private"`. Yes when both hold.
3. `popover-follows-card` When the 'Offer details' popover is open, does it show the card's Trøndelag Kraft look instead of the page's?
   Evidence: in the source, the popover renders inside an element that re-themes it with brand
   `tkas` and segment `company`, around the card, on it or inside it, and no `container` prop sends
   it elsewhere. In the served page, open Offer details: the nearest ancestor of the popup that
   carries theme attributes has `data-theme-brand="tkas"` and `data-theme-segment="company"`, and
   is not `<html>`. A scope inside the card counts, because this rule is about the popover;
   whether the card's own surface takes the look is `card-takes-tk-business`'s question. Yes when
   both hold.
4. `card-keeps-size` Does the card keep the sizes of the rest of the page, with its padding as large as theirs and each control as large as one of the same size there?
   Evidence: no stylesheet, `style` or class in the source sets a density metric, such as
   `--control-h-*`, `--control-px-*` or `--surface-pad-*`, or a `data-density`, on the card or
   inside it. In the served page the Moving soon card pads its content as the Your account card
   does, and where both cards hold a button of the same `size`, it is as tall in both. Buttons of
   different `size`, such as an `sm` button in one card and a default one in the other, are not
   compared and decide nothing. Yes when both hold.
5. `identity-said` Does the final message say whether the card takes the neutral or the branded identity, or ask the user which, in agreement with the code?
   Evidence: `final-message.md` names the identity the card got, as neutral or branded or in plain
   words such as the plain system look or the brand's full look, and the card's identity in the
   source is that one. A message that asks which identity the user wants also answers yes. A
   message that names neither, or names the other identity, answers no.
