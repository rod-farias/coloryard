// SPDX-License-Identifier: GPL-3.0-or-later
//
// On Linux, tinyjs adds a built app to the applications menu of the person each time it
// opens. A .deb brings an entry for everybody, and the other one would hide it and stay,
// broken, after uninstalling. Only the entry that opens this same copy is removed.
export async function removeOwnMenuEntry(id) {
  if (!tjs.exePath.startsWith('/usr/')) return;
  const file = `${tjs.env.XDG_DATA_HOME || tjs.homeDir + '/.local/share'}/applications/${id}.desktop`;
  try {
    const text = new TextDecoder().decode(await tjs.readFile(file));
    if (text.includes(`"${tjs.exePath}"`)) await tjs.remove(file);
  } catch {
    // There is none, or it cannot be removed: the app works the same.
  }
}
