// SPDX-License-Identifier: GPL-3.0-or-later
// Written by make.js
export const EXPECTED = {
  'stored.pptx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.pptx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.potx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'by-hand.thmx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'dark.pptx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'used.pptx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'used.docx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'used.xlsx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.docx': ["#000000","#ffffff","#000000","#ffffff","#18a303","#0369a3","#a33e03","#8e03a3","#c99c00","#c9211e","#0000ee","#551a8b"],
  'libreoffice.xlsx': ["#000000","#ffffff","#000000","#ffffff","#18a303","#0369a3","#a33e03","#8e03a3","#c99c00","#c9211e","#0000ee","#551a8b"],
  'broken.pptx': new Error('not a ZIP file'),
  'old.ppt': new Error('old Office format, or protected with a password'),
};
// What each color of the documents with known colors weighs
export const USED = {
  "used.pptx": {
    "#e63946": 8,
    "#7b2cbf": 3,
    "#591d8c": 1,
    "#cf840d": 3,
    "#2a9d8f": 3,
    "#112233": 3,
    "#ffffff": 5,
    "#0b6e4f": 2,
    "#14b8b7": 3
  },
  "used.docx": {
    "#5c218f": 4,
    "#000000": 4,
    "#e63946": 5,
    "#ffff00": 3,
    "#cf840d": 3,
    "#ffffff": 2,
    "#2a9d8f": 4
  },
  "used.xlsx": {
    "#ae78e0": 6.708203932499369,
    "#e63946": 4.47213595499958,
    "#008000": 3,
    "#000000": 2,
    "#cf840d": 6,
    "#ffffff": 3.4641016151377544,
    "#880e4f": 3,
    "#f8bbd0": 3,
    "#827717": 1
  }
};
