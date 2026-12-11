# Portfolio fonts

These unmodified WOFF2 files are vendored from Vercel's `geist` npm package, version **1.10.0**:
https://registry.npmjs.org/geist/-/geist-1.10.0.tgz

Upstream: https://github.com/vercel/geist-font License: SIL Open Font License 1.1, reproduced in
`Geist-LICENSE.txt`.

| File                    | Role                                   | Tailwind utility |
| ----------------------- | -------------------------------------- | ---------------- |
| GeistPixel-Grid.woff2   | Optional grid display alternative      | font-geistGrid   |
| GeistPixel-Square.woff2 | Headings, navigation, and default face | font-geistSquare |
| GeistPixel-Circle.woff2 | Dot matrix labels and section numbers  | font-geistCircle |

Geist Pixel ships a single regular weight per shape. Former bold display roles use CSS
`font-weight: 700` (browser-synthesized bold), while regular roles stay at 400. This is not a
separate upstream bold font. DM Sans remains the running-copy face. Geist includes punctuation, so
there is no separate punctuation fallback.

Font declarations and critical preloads live in `public/index.html`. Tailwind families live in
`tailwind.config.js`; default and label stacks live in `src/index.css`. Self-hosting keeps font
requests on the site's origin and adds no runtime dependency. When updating, copy the same three
files and license from the new official package, then update this version and the HTML comment.
