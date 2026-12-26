#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the app and makes the two downloads for Linux, in dist/packages/:
#   coloryard-<version>-linux-x86_64.tar.gz   a folder that works from anywhere
#   coloryard_<version>_amd64.deb             for Debian, Ubuntu and Linux Mint
#
#   tools/package-linux.sh
#
# Needs tinyjs, dpkg-deb and binutils. As every `tinyjs build`, it empties dist/ first.
set -e
cd "$(dirname "$0")/.."
umask 022

id=cl.ffr.coloryard
version=$(sed -n 's/^ *"version": "\(.*\)",$/\1/p' tinyjs.json)
[ -n "$version" ] || { echo 'no version in tinyjs.json'; exit 1; }
[ "$(uname -m)" = x86_64 ] || { echo 'only x86_64 for now'; exit 1; }
tinyjs=$(dirname "$(readlink -f "$(command -v tinyjs)")")

# What tinyjs carries changes with its version, and so do the licenses to give with it.
grep -qx "Made for tinyjs $(sed 's/^v//' "$tinyjs/VERSION")" LICENSES/THIRD-PARTY.txt ||
  { echo "LICENSES/THIRD-PARTY.txt is not for this version of tinyjs: see DEVELOPMENT.md"; exit 1; }

tinyjs build

# The binaries come from tinyjs, so the system where this runs should not matter. Check it.
newest=$(objdump -T dist/coloryard dist/launcher | grep -o 'GLIBC_[0-9.]*' | sort -Vu | tail -1)
[ "$(printf '%s\n' "$newest" GLIBC_2.35 | sort -V | tail -1)" = GLIBC_2.35 ] ||
  { echo "it needs $newest, which Ubuntu 22.04 does not have"; exit 1; }

box=$(mktemp -d)
trap 'rm -rf "${box:?}"' EXIT
mkdir -p dist/packages

# The folder
folder=$box/coloryard
mkdir "$folder"
install -m 755 dist/coloryard dist/launcher "$folder"
install -m 644 dist/icon.png packaging/linux/README.txt LICENSE "$folder"
install -Dm 644 -t "$folder/LICENSES" LICENSES/Apache-2.0.txt LICENSES/THIRD-PARTY.txt
install -m 644 "$tinyjs/LICENSE" "$folder/LICENSES/tinyjs-MIT.txt"
tar -czf "dist/packages/coloryard-$version-linux-x86_64.tar.gz" --owner=0 --group=0 -C "$box" coloryard

# The .deb
root=$box/deb
doc=$root/usr/share/doc/coloryard
install -Dm 755 -t "$root/usr/lib/coloryard" dist/coloryard dist/launcher
install -Dm 644 -t "$root/usr/lib/coloryard" dist/icon.png
mkdir "$root/usr/bin"
ln -s ../lib/coloryard/coloryard "$root/usr/bin/coloryard"
install -Dm 644 -t "$root/usr/share/applications" "packaging/linux/$id.desktop"
install -Dm 644 assets/icon.png "$root/usr/share/icons/hicolor/512x512/apps/$id.png"
install -Dm 644 src/frontend/logo.svg "$root/usr/share/icons/hicolor/scalable/apps/$id.svg"
install -Dm 644 -t "$doc" LICENSES/THIRD-PARTY.txt
{
  cat << END
Coloryard
Source: https://github.com/rod-farias/coloryard

Copyright (C) 2026 Rodrigo Farías
License: GPL-3.0-or-later. On Debian and Ubuntu, the text of the GPL 3 is in
/usr/share/common-licenses/GPL-3.

The conversion of CMYK colors comes from pdf.js, by the Mozilla Foundation, under the
Apache License 2.0, whose text is in /usr/share/common-licenses/Apache-2.0.

It includes tinyjs, under the license below, and the software that tinyjs carries, listed
with its licenses in THIRD-PARTY.txt, in this folder.

END
  cat "$tinyjs/LICENSE"
} > "$doc/copyright"
mkdir "$root/DEBIAN"
cat > "$root/DEBIAN/control" << END
Package: coloryard
Version: $version
Architecture: amd64
Section: graphics
Priority: optional
Installed-Size: $(du -sk "$root/usr" | cut -f1)
Maintainer: Rodrigo Farías <57115850+rod-farias@users.noreply.github.com>
Homepage: https://github.com/rod-farias/coloryard
Depends: libc6 (>= 2.35), libstdc++6 (>= 12), libgcc-s1, libffi8, libwebkit2gtk-4.1-0, libgtk-3-0t64 | libgtk-3-0, libayatana-appindicator3-1, libpipewire-0.3-0t64 | libpipewire-0.3-0, libxtst6
Description: complete color palettes from a color, an image or a file
 Coloryard turns a color, a logo or a file into a complete set of colors for
 presentations, websites and applications, with readable text and chart colors
 that color-blind people can tell apart.
 .
 It exports them to PowerPoint, LibreOffice, design programs and the web, and
 has tools to pick, convert, combine and compare colors.
END
dpkg-deb --root-owner-group --build "$root" "dist/packages/coloryard_${version}_amd64.deb" > /dev/null

ls -lh dist/packages
