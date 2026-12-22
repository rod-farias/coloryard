// SPDX-License-Identifier: GPL-3.0-or-later
//
// The window opens at the size in tinyjs.json, the room the Codes view of the Colors
// tab needs without scrolling. On Linux, WebKit enlarges pages when the desktop uses
// more than 96 DPI (120 makes them 25 % larger), but not the window, so the page would
// get less room. This grows the window by the same factor, within the free part of its
// screen.

// The size in tinyjs.json. Fixed here, so that a page reloaded in a window that has
// already grown does not make it grow again.
const ROOM = { width: 1180, height: 720 };

export async function fitWindow() {
  if (!globalThis.tiny) return; // the page opened in a browser
  const state = await tiny.win.getState();
  const zoom = state.width / innerWidth;
  const wanted = { width: Math.ceil(ROOM.width * zoom), height: Math.ceil(ROOM.height * zoom) };
  if (state.width >= wanted.width && state.height >= wanted.height) return;
  const screens = await tiny.app.screens();
  const area = (screens.find((screen) => screen.id === state.screenId) ?? screens[0]).visible;
  // The title bar and borders.
  const extra = { width: state.outer.width - state.width, height: state.outer.height - state.height };
  const width = Math.min(Math.max(state.width, wanted.width), area.width - extra.width);
  const height = Math.min(Math.max(state.height, wanted.height), area.height - extra.height);
  await tiny.win.setSize(width, height);
  // center() would use the old size.
  await tiny.win.setPosition(
    Math.round(area.x + (area.width - width - extra.width) / 2),
    Math.round(area.y + (area.height - height - extra.height) / 2),
  );
}
