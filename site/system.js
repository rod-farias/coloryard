// SPDX-License-Identifier: GPL-3.0-or-later
// Names the visitor's system in the main button and puts its files first. Without this,
// the page has the same downloads in their usual order.
const agent = navigator.userAgent;
const system = /Windows NT/.test(agent) ? 'windows' : /Linux/.test(agent) && !/Android/.test(agent) ? 'linux' : null;
if (system) {
  document.getElementById('get').textContent = document.getElementById('get').dataset[system];
  const files = document.querySelector(`[data-system="${system}"]`);
  files.parentElement.prepend(files);
}
