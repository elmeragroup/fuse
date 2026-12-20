import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * The AspectRatio recipe, one fraction utility per ratio string. The fractions are literal, so a
 * host that redefines the theme variable behind Tailwind's video ratio utility cannot change a
 * 16:9 frame. Every class is a fixed string, so Tailwind-source and standalone-CSS consumers both
 * get it. It is package-private, and the facade exports the ratio strings, not the recipe.
 *
 * The base is `relative`, so an absolutely placed child fills the frame. A direct `img` or
 * `video` child is a block. Inline, it would sit on a text baseline, and the line's descender
 * space would grow the frame past its ratio in a host without Tailwind's preflight.
 *
 * A box with a ratio is at least as tall as its content, so content taller than the frame used to
 * stretch it. Each direct child is at most the frame's height, a `max-h-full`, and clips what it
 * draws past its own box with `overflow-clip`, so its content never paints over the next element.
 * The child clips, not the frame, because an element's overflow never clips its own outline or
 * shadow: the focus ring of a child that fills the frame stays whole in every engine, where the
 * frame's clip would cut it and `overflow-clip-margin` has no Safari support. The child's clip
 * still cuts what its descendants draw past its box, a focus ring included, as in a wrapper `div`
 * around a `size-full` Button. No CSS at the browser floor clips a child's content and spares a
 * descendant's ring, so this is a documented limit: `overflow-visible` on the child restores the
 * ring. `overflow-clip` is no scroll container, so the child keeps its automatic minimum. A direct `img` or `video` covers
 * its box, cropped, so a `w-full` image capped at the frame's height is not squashed. Each of these
 * sits in `:where()`, so a consumer's `max-h-*`, `overflow-*` or `object-*` class replaces it. Text
 * placed straight in the frame, with no element around it, has no box to cap and still grows the
 * frame. In a flex column, a child taller than the frame still grows it, as before, because the
 * column sizes the frame to its content before the cap resolves.
 */
export const aspectRatioVariants = tv({
  base: "relative [&>img]:block [&>video]:block [:where(&>*)]:max-h-full [:where(&>*)]:overflow-clip [:where(&>img)]:object-cover [:where(&>video)]:object-cover",
  variants: {
    ratio: {
      "1:1": "aspect-1/1",
      "4:3": "aspect-4/3",
      "3:4": "aspect-3/4",
      "3:2": "aspect-3/2",
      "2:3": "aspect-2/3",
      "16:9": "aspect-16/9",
      "9:16": "aspect-9/16",
    },
  },
  // Required shape: elmera/enforce-variant-standard makes every recipe declare
  // `defaultVariants`. There is no default ratio. AspectRatio requires the prop.
  defaultVariants: {},
});
