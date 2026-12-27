// SPDX-License-Identifier: GPL-3.0-or-later
//
// Palettes to start from, made for Coloryard and not taken from any collection. Their
// colors always go in the same order: main, accent, another one, background and text.
// chooseParts() must find the same parts by itself, so that a palette gives the same
// proposals when its codes are pasted; the tests check it. The names are in ../locales.
import { formatPalette } from './palette.js';

export const GALLERY = {
  work: {
    harbor: '#0060a6 #d78a46 #63a4b3 #eef6fd #162232',
    ledger: '#0d7a66 #d4aa5a #5f85a1 #eef8f4 #092725',
    blueprint: '#285cc2 #35b9c0 #9c76a4 #f0f5fd #1a2133',
    brick: '#a43c33 #457b9f #d7ac68 #fcf3ed #301b18',
    quorum: '#6a377a #33a6a0 #d993ae #f9f3fa #281c2d',
    workshop: '#cb5a1a #426882 #88b3c1 #edf7fc #132331',
  },
  calm: {
    mist: '#3b7e99 #81b292 #b3aad4 #edf7fb #0f2430',
    lagoon: '#248b88 #bdb377 #7195c3 #edf8f7 #092728',
    siesta: '#7968a9 #79b5cc #e0acc8 #f6f3fc #211f31',
    greenTea: '#547e4b #c7a570 #5f9897 #f4f6ee #152619',
    shore: '#a26c4a #558fa6 #d2c498 #f9f4ec #2f1d12',
    dusk: '#4e5895 #db918b #a48eb4 #f4f4fd #1e2032',
  },
  energetic: {
    carnival: '#e91b49 #2389e2 #f8c20d #f9f4ec #2d1b27',
    spark: '#ec5900 #6050b3 #65d2d2 #fcf3ed #201f32',
    goal: '#00943a #2f58c8 #fa7c20 #f1f7f0 #11271c',
    skate: '#be20a8 #21d1ca #e6d675 #faf2f9 #291c2c',
    cumbia: '#723fd9 #fa6a57 #fac131 #f5f4fd #211f31',
    surf: '#007ed1 #f3743f #add658 #edf7fc #182232',
  },
  elegant: {
    velvet: '#881f38 #c7a165 #956c82 #fcf3ee #301a1e',
    opera: '#364789 #ccb170 #937ba6 #f8f5ec #1d2032',
    emerald: '#00734d #c18569 #9ac2af #f7f5ec #0e271f',
    rosewood: '#86463a #7bab95 #d9b696 #fcf3ed #301b18',
    orchid: '#8d4383 #8ea974 #e2afae #fbf2f8 #2a1c2b',
    peacock: '#00758d #c38aaf #87c7b5 #ecf8fa #0e252f',
  },
  nature: {
    forest: '#26792f #ce8953 #bbc679 #f5f6ed #152619',
    desert: '#c56a3c #5c4a7b #e1bf80 #faf4ec #301c15',
    glacier: '#2584b2 #71cbb9 #8e8eb0 #edf7fb #112431',
    meadow: '#659815 #9868ba #edcc48 #f5f6ed #1a2514',
    volcano: '#c1351e #eba941 #63567b #fdf3ef #271d2e',
    reef: '#e3655a #1d97a3 #e6c873 #fbf4ed #0a262c',
  },
  soft: {
    sorbet: '#eb8a99 #96d3bd #e7cf94 #fdf2f2 #2f1a21',
    cloud: '#76aedd #ecb5ce #ddd6a9 #eef6fd #142332',
    mint: '#72c9a4 #b0a9e1 #edbfab #eff8f2 #0b2722',
    lilac: '#b593dc #a0dcac #efca9f #f8f3fb #241e30',
    peach: '#eca071 #81bfd4 #dfafda #fcf3ed #301c15',
    pistachio: '#aec76c #e69cac #91c8d6 #f5f6ed #1c2513',
  },
  cozy: {
    bakery: '#a4622a #98464b #e9c67d #f9f4ec #2f1d12',
    hearth: '#ae4022 #e6b14e #586a46 #fbf4ed #301b16',
    quince: '#eaa52b #984742 #77894a #f8f5ec #301c13',
    wool: '#9f4762 #4e9493 #e2b793 #fdf3ef #2f1a21',
    clay: '#b4644b #415735 #e4c195 #fbf4ed #301c13',
    spice: '#b36e0d #853e69 #9b9648 #f9f4ec #2d1b27',
  },
  digital: {
    signal: '#544edd #40d4a6 #de82b7 #f2f5fd #1e2032',
    terminal: '#00a05b #7d62b7 #5ed9e6 #eff8f2 #092728',
    pixel: '#db2c87 #24a5da #e8d34f #fcf2f7 #182232',
    orbit: '#7541b8 #f69c51 #4ac3da #f5f4fd #201f32',
    fiber: '#0088a8 #df7f7c #7d77b3 #edf7fa #0f2430',
    neon: '#297cef #a4e550 #bf6fc4 #f0f6fd #192133',
  },
};

const names = new Map(Object.values(GALLERY).flatMap(Object.entries).map(([name, codes]) => [codes, name]));

// The name in GALLERY of the palette with exactly these colors, or undefined.
export const suggestionOf = (colors) => names.get(formatPalette(colors));
