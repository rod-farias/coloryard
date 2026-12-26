// SPDX-License-Identifier: GPL-3.0-or-later
//
// The end of the Settings window: the version, and links that open in the browser of the
// system instead of in the window of the app.
import { $ } from './dom.js';
import { notify } from './notice.js';

let version = null;

export function drawAbout(t) {
  $('about-website').href = t.ui.aboutWebsiteAddress;
  $('about-version').textContent = version ? t.ui.aboutVersion.replace('{n}', version) : '';
}

// `getTexts` gives the texts of the language in use.
export async function startAbout(getTexts) {
  if (!globalThis.tiny) return; // the page opened in a browser, where the links work alone
  $('about').addEventListener('click', async (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    event.preventDefault();
    try {
      await tiny.app.shell.open(link.href);
    } catch (error) {
      console.error(error);
      $('settings').close(); // it would cover the notice
      notify(getTexts().ui.linkFailed.replace('{url}', link.href), { long: true });
    }
  });
  ({ version } = await tiny.app.info());
  drawAbout(getTexts());
}
