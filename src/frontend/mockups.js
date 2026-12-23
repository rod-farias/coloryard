// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small realistic layouts that show a color system in use. They are painted by
// mockups.css with the variables that cssVariables() gives. `t` is the `sample`
// part of a locale: fixed texts of ours, so they are not escaped. With `picture` they
// are taller and leave a place for an image, which mockup() in dom.js fills.
import { GEAR } from './icons.js';

// The inside of the gear of the app, to draw it at another size.
const GEAR_PATHS = GEAR.replace(/^<svg[^>]*>|<\/svg>$/g, '');

// Each bar fills the height of the chart and paints its own part, so that its height
// does not hang on that of the card, which WebKit does not always know at the first go.
const bars = `<div class="m-bars">${[62, 88, 48, 74, 38, 56].map((height, i) => `<i style="background:linear-gradient(to top,var(--color-chart-${i + 1}) ${height}%,transparent 0)"></i>`).join('')}</div>`;
const button = (text, kind = '') => `<span class="m-button ${kind}">${text}</span>`;
const pill = (text, kind = '') => `<span class="m-pill ${kind}">${text}</span>`;
const link = (text) => `<span class="m-link">${text}</span>`;
const card = (tag, title, text) => `<div class="m-card">${tag}<b>${title}</b><p>${text}</p></div>`;

// `on` is the role of the color behind it, and `width` the most pixels it can use.
const place = (picture, on, width = 800) => (picture ? `<div class="m-picture" data-on="${on}" data-width="${width}"></div>` : '');
const start = (picture, kind = '') => `<div class="mockup ${kind} ${picture ? 'with-picture' : ''}">`;

const svg = (paths, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const SEARCH = svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>');
const USER = svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>');
const CHAT = svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>', 16);
const BACK = svg('<path d="M15 6l-6 6 6 6"/>', 16), NEXT = svg('<path d="M9 6l6 6-6 6"/>', 16);
const CHECK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 12);

const nav = (t, icons = false) => `<div class="m-nav"><b>Northwind</b><span>${t.articles}</span><span>${t.guides}</span>${link(t.contact)}${icons ? `<span class="m-icon">${SEARCH}</span><span class="m-icon">${USER}</span>` : ''}</div>`;
const hero = (t) => `<div class="m-hero"><h3>${t.headline}</h3><p>${t.lead}</p>${button(t.start)} ${button(t.subscribe, 'accent')}</div>`;
// The hero as one slide of a carousel: arrows at its sides and a dot for each slide.
const carousel = (t) => `<div class="m-carousel"><span class="m-arrow">${BACK}</span>${hero(t)}<span class="m-arrow">${NEXT}</span><div class="m-dots"><i class="on"></i><i></i><i></i></div></div>`;
// Things that float above the page, at the bottom.
const floating = (t) => `<div class="m-cookies">${t.cookies} ${button(t.cookiesOk)}</div><div class="m-help">${CHAT}${t.help}</div>`;

// A bit of everything in little space, to compare proposals side by side.
export const summary = (t, picture) => `${start(picture, 'm-summary')}${nav(t)}${hero(t)}${place(picture, 'background')}<div class="m-cards">
${card(pill(t.popular, 'accent'), t.gardens, `${t.gardensText} ${link(t.more)}`)}<div class="m-card">${bars}</div></div></div>`;

export const website = (t, picture) => `${start(picture)}${nav(t, true)}${carousel(t)}${place(picture, 'background')}<div class="m-cards">
${card(pill(t.new), t.mornings, `${t.morningsText} ${link(t.more)}`)}${card(pill(t.popular, 'accent'), t.gardens, `${t.gardensText} ${link(t.more)}`)}</div>${floating(t)}</div>`;

const box = (checked) => `<span class="m-check ${checked ? 'on' : ''}">${checked ? CHECK : ''}</span>`;
const row = (number, name, status, selected = '') => `<div class="m-row ${selected}">${box(selected)}<span>${number}</span><span>${name}</span><span>${status}</span></div>`;
const radios = (t) => `<div class="m-radios">${t.periods.map((period, i) => `<span><i class="${i === 1 ? 'on' : ''}"></i>${period}</span>`).join('')}</div>`;
const titleBar = (t) => `<div class="m-titlebar"><i class="m-logo"></i><b>${t.appTitle}</b>${svg('<path d="M6 12h12"/>', 14)}${svg('<rect x="6" y="6" width="12" height="12" rx="1"/>', 14)}${svg('<path d="M6 6l12 12M18 6L6 18"/>', 14)}</div>`;
export const application = (t, picture) => `${start(picture, 'm-app')}${titleBar(t)}<div class="m-window"><div class="m-side">${place(picture, 'surface', 216)}<b>${t.orders}</b><span class="on">${t.allOrders}</span><span>${t.customers}</span><span>${t.reports}</span><span class="m-settings">${svg(GEAR_PATHS, 16)}${t.settings}</span></div>
<div class="m-main"><div class="m-tools"><span class="m-field">${t.search}</span>${button(t.newOrder)}</div>${radios(t)}
<div class="m-table"><div class="m-row m-head">${box(false)}<span>${t.order}</span><span>${t.customer}</span><span>${t.status}</span></div>
${row(1041, 'A. Rivera', pill(t.paid, 'success'))}${row(1042, 'L. Chen', pill(t.pending, 'warning'), 'selected')}${row(1043, 'S. Okafor', pill(t.failed, 'error'))}</div>
<p>${t.count}</p>${button(t.delete, 'error')} ${button(t.approve, 'success')}</div></div></div>`;

export const slide = (t, picture) => `${start(picture, 'm-slide')}<h3>${t.slideTitle}</h3>${place(picture, 'surface')}<div class="m-body"><ul>${t.points.map((point) => `<li>${point}</li>`).join('')}</ul>${bars}</div><div class="m-foot"><span>${t.review}</span><span>7</span></div></div>`;
