#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Takes the screenshots of the READMEs again, in both languages, with the real app on an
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
    LANG_UI=$system SCREEN=1300x1200 tools/offscreen.sh tools/screenshots.sh || exit 1
    mkdir -p "docs/screenshots/$language"
    for name in proposals palette dark export combinations image; do
      convert "dist/offscreen/$name.png" -strip -define png:compression-level=9 "docs/screenshots/$language/$name.png" || exit 1
    done
  done
  exit
fi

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
for _ in {1..50}; do [ "$(xdotool getactivewindow)" = "$window" ] || break; sleep .1; done
sleep 1.5
write /; sleep 1 # the dialog of the system opens its field for the path, and loses what comes before
write "${PWD#/}/tools/test-images/northwind.svg"; keys Return; sleep 3
[ "$(xdotool getactivewindow)" = "$window" ] || { echo 'the image was not opened'; exit 1; }
shot image
close_app
