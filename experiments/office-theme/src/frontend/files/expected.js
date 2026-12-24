// SPDX-License-Identifier: GPL-3.0-or-later
// Written by make.js
export const EXPECTED = {
  'stored.pptx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.pptx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.potx': ["#3c3940","#f7f6f8","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'by-hand.thmx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'dark.pptx': ["#000000","#ffffff","#63219c","#ffffff","#7b2cbf","#cf840d","#0b6e4f","#da5788","#0095db","#a21c10","#7b2cbf","#653e00"],
  'libreoffice.docx': ["#000000","#ffffff","#000000","#ffffff","#18a303","#0369a3","#a33e03","#8e03a3","#c99c00","#c9211e","#0000ee","#551a8b"],
  'libreoffice.xlsx': ["#000000","#ffffff","#000000","#ffffff","#18a303","#0369a3","#a33e03","#8e03a3","#c99c00","#c9211e","#0000ee","#551a8b"],
  'broken.pptx': new Error('not a ZIP file'),
  'old.ppt': new Error('old Office format, or protected with a password'),
};
