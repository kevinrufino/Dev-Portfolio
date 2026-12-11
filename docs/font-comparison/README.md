# Font comparison

These screenshots compare the live portfolio's original fonts with three Geist Pixel display
treatments on `/projects/swoosh-404`. Each panel uses the same viewport: 1440 × 1000 on desktop, 390
× 844 on mobile. Videos were paused for capture; animated media can differ between panels.

- **Before:** the production site at https://www.kevcreative.dev, captured on December 11, 2026,
  using its original OffBit display families.
- **A — Square:** solid pixel strokes, closest to the existing appearance.
- **B — Grid:** a finer square-grid texture.
- **C — Circle:** circular dot-matrix strokes.

After panels use the local production build with the display family switched in browser CSS for
comparison. All after options use Geist Pixel Circle for small section labels and retain DM Sans for
running copy. They are alternatives, not three separate pages or font selectors shipped to visitors.

![Desktop before and after options](desktop.jpg)

![Mobile before and after options](mobile.jpg)

The page's layout, sizes, letter spacing, colors, and project content are the same across the after
options. Geist Pixel is single-weight; these initial options show its regular weight. No horizontal
document overflow was observed at either viewport in any option.

The draft PR defaults to **A — Square** for headings and navigation, with **Circle** for small dot
labels. Grid is available as an alternative utility.

## Square weight comparison

![Original bold, Square regular, and synthesized bold](square-weights.jpg)

The PR uses Square with CSS `font-weight: 700` for the former bold display roles, preserving regular
weight for former regular roles. The heavier treatment is synthesized by the browser because
upstream Geist Pixel has no separate bold weight. It may vary slightly by browser. Small Circle
labels remain regular.
