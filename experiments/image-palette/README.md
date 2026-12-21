# Palettes from images experiment

Disposable code. It answers one question: can Coloryard find the colors that matter
in a logo or a photo, well enough to start a palette from them?

    node make.js [folder with images]

It checks `extract.js` on ten images made with ImageMagick, whose colors are known,
and writes `out/index.html`: each image, where its colors were found, and the six
proposals that the app would make from them, with the image inside each one. SVG files need Inkscape here; in the app
the page would draw them. Real images stay out of the repository.

## How it works

1. Pixels are picked, never averaged, so the colors are the ones in the image. Large
   images are sampled down to about 400,000 pixels. Transparent ones are ignored.
2. Pixels on a contour count little, because most are blends of two areas.
3. k-means in Oklab, starting from the fullest cells of a histogram, without chance.
4. Out go the blends between two other colors, and what is only along some edges of
   the image, such as the leftover of a crop.
5. Up to five are chosen by area, vividness and distance to those already chosen. If
   one color covers more than half, the others are measured without it. An image with
   two colors gives two.
6. A near white that covers 2 % or more enters even if it was not chosen, because it
   catches the eye and makes a good page background. With five colors already, it takes
   the place of one of two similar ones; if all are clearly different, it stays out.
   The maintainer missed the bright snow of a photo, which had lost to a third green.

## Results

**2026-12-21, on Linux, in Node.** The nine lossless images give exactly their colors:
transparent background, a small red detail, thin text, a cropped edge, five colors.
The compressed JPEG gives them nearly exact (`#234c96` for `#1f4e9e`).

Ten real images, seven logos and three photos, take between 2 and 400 ms. The same
logo as GIF and as JPEG gives nearly the same brown. To be judged by eye by the
maintainer.

Known limits:

- With more than five colors, one is left out; in one logo it was the black of the text.
- A shaded logo can give a gray that is only a shadow.
- A frame that does not go around the whole image is taken for a leftover.
- The dots mark the first pixel found, often on an edge. The app should choose a better
  place.
