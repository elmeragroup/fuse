---
"@elmeragroup/fuse-effect": patch
---

The Carousel's `previous`, `next` and `autoplay` buttons now rest on the card fill, as React Fuse's
do. Before, they rested transparent and showed the page behind them. A background class on the
consumer's own builder still replaces the fill.
