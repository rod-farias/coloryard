#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Takes the screenshots of the READMEs and the website again, in both languages, with the real app on an
# invisible display. They go to docs/screenshots/en/ and es/. Look at them afterwards: the
# clicks are at fixed places of the window, so a change of the interface can miss them.
#
#   tools/screenshots.sh [en|es]
#
# Needs the same as tools/offscreen.sh, which runs this file again as its scenario.

if [ -z "$OUT" ]; then
  cd "$(dirname "$0")/.." || exit 1
  for language in ${1:-en es}; do
    [ $language = es ] && system=es_CL.UTF-8 || system=en_US.UTF-8
    LANG_UI=$system SCREEN=1300x1200 TIME_LIMIT=150 tools/offscreen.sh tools/screenshots.sh || exit 1
    mkdir -p "docs/screenshots/$language"
    for name in proposals palette dark export combinations image file eyedropper codes contrast gradient names library settings; do
      convert "dist/offscreen/$name.png" -strip -define png:compression-level=9 "docs/screenshots/$language/$name.png" || exit 1
    done
  done
  exit
fi

[[ $LANG = es* ]] && spanish=1
say() { [ "$spanish" ] && echo "$2" || echo "$1"; } # in English, in Spanish
# In the file dialog of the system. It opens its field for the path with "/", and loses
# what comes before.
choose_file() {
  for _ in {1..50}; do [ "$(xdotool getactivewindow)" = "$window" ] || break; sleep .1; done
  sleep 1.5
  write /; sleep 1; write "${1#/}"; keys Return; sleep 3
  [ "$(xdotool getactivewindow)" = "$window" ] || { echo "$1 was not opened"; exit 1; }
}
save_palette() { # colors, x and y of the proposal, name
  click 200 25; click 100 88; click 200 143; keys ctrl+a; write "$1"; keys Return
  click "$2" "$3"; click 950 91; click 440 91; keys ctrl+a; xdotool type --delay 40 "$4"; keys Return
}
size() { xdotool windowsize "$window" "$1" "$2"; sleep .8; }

open_app
size 1180 1110
click 200 143; keys ctrl+a; write '#2f6bd8 #f2b01e'; keys Return
click 900 215 # takes the focus out of the field
shot proposals

click 200 420; size 1180 1150; shot palette
click 1123 91; shot dark
click 1062 91
click 1115 745; shot export
keys Escape

click 277 25; size 1180 720
click 200 88; keys ctrl+a; write '#2f6bd8'; keys Return
click 640 200; shot combinations

click 200 25; size 1180 985
click 220 88; click 590 200
choose_file "$PWD/tools/test-images/northwind.svg"
shot image

cp tools/test-office/complex.pptx "$HOME/Northwind.pptx"
click 343 88; click 590 233; choose_file "$HOME/Northwind.pptx"; shot file

click 277 25; size 1180 720
click 522 183; shot codes
click 748 183; shot contrast
click 847 183; click 955 262; keys ctrl+a; write '#f2b01e'; keys Return; click 985 456; shot gradient
click 970 183; click 613 234; write "$(say blue azul)"; shot names

# The eyedropper hides the app, so there has to be something behind.
convert -background '#e4e4e4' -density 400 tools/test-images/northwind.svg -resize 620x620 -gravity center -extent 1300x1200 "$HOME/behind.png"
display -window root "$HOME/behind.png"
click 438 105; sleep 1.5
xdotool mousemove 640 480; sleep .3; xdotool mousemove 652 492; sleep .8; shot eyedropper root
mogrify -crop 1180x720+60+240 +repage "$OUT/eyedropper.png"
keys Escape; sleep .8

size 1180 720
save_palette '#2f6bd8 #f2b01e' 200 420 Northwind
save_palette '#7f2c1d #d9622b #f2b84b' 200 420 "$(say Bakery Panadería)"
save_palette '#1f7a6d #e2553d' 980 420 "$(say 'Spring report' 'Informe de primavera')"
click 370 25; sleep 4; shot library

click 1137 25; keys Tab; keys Down; keys Down; shot settings
keys Escape
close_app
