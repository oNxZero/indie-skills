# Live text on a real render

Show what the visitor types on a real rendered document (a CV, a letter, a certificate) at the exact spot, in the document's own font. It looks like the product working, because it is the product's output.

## Steps

1. **Render the page** with the product's own engine (for example react-pdf) to a PDF, then to PNG with `pdftoppm -r 300`.
2. **Measure the line** you want to replace in PDF points: `pdftotext -bbox-layout` or pdf.js `getTextContent` gives each word's box and baseline. A4 is 595.28 x 841.89 pt.
3. **Paint the line out** of the PNG with ImageMagick: `-fill <colour> -draw "rectangle x0,y0 x1,y1"` with points times `width / 595.28`. On a coloured band, sample the fill from a pixel just inside the box (`%[pixel:p{x,y}]`) so every colour variant matches.
4. **Subset the template's font** for the web (`pyftsubset` to WOFF2, Latin plus German characters) and load it with `@font-face`.
5. **Place the live line** in a page box with `container-type: inline-size`, so `1cqw` is one hundredth of the page width: `1cqw = 5.9528 pt` on A4. With `line-height: 1`, the top of the line is `baseline - ascent * size`; for Open Sans the ascent is about 0.888 em. Example: a name at baseline 51 pt, 26 pt size: `font-size: 4.368cqw; top: calc((51 - .888 * 26) / 5.9528 * 1cqw)`.
6. **Fit long input** the way the template would: measure `scrollWidth` and shrink the font size so the line stays inside its box.
7. **Check the alignment** by overlaying the live line on the original, unpainted render in a contrasting colour; it must cover the original exactly.

## Around it

- Hand the typed text to the editor in one `sessionStorage` entry, apply it once the editor has settled, then delete it, and list the key in the privacy page (`ui-quality`, hand-offs).
- Nothing is sent to a server; say so in the privacy page.
- Re-render when the template changes; keep the box coordinates in the render script next to the paint step, with a comment saying how they were measured.
- Other lines (an e-mail, a job title, a date) work the same way; a typing scene can fill several lines in sequence with a caret on the active one.
