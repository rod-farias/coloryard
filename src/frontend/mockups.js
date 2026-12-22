// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small realistic layouts that show a color system in use. They are painted by
// mockups.css with the variables that cssVariables() gives. `t` is the `sample`
// part of a locale: fixed texts of ours, so they are not escaped. With `picture` they
// are taller and leave a place for an image, which mockup() in dom.js fills.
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

const nav = (t) => `<div class="m-nav"><b>Northwind</b><span>${t.articles}</span><span>${t.guides}</span>${link(t.contact)}</div>`;
const hero = (t) => `<div class="m-hero"><h3>${t.headline}</h3><p>${t.lead}</p>${button(t.start)} ${button(t.subscribe, 'accent')}</div>`;

// A bit of everything in little space, to compare proposals side by side.
export const summary = (t, picture) => `${start(picture)}${nav(t)}${hero(t)}${place(picture, 'background')}<div class="m-cards">
${card(pill(t.popular, 'accent'), t.gardens, `${t.gardensText} ${link(t.more)}`)}<div class="m-card">${bars}</div></div></div>`;

export const website = (t, picture) => `${start(picture)}${nav(t)}${hero(t)}${place(picture, 'background')}<div class="m-cards">
${card(pill(t.new), t.mornings, `${t.morningsText} ${link(t.more)}`)}${card(pill(t.popular, 'accent'), t.gardens, `${t.gardensText} ${link(t.more)}`)}</div></div>`;

const row = (number, name, status, selected = '') => `<div class="m-row ${selected}"><span>${number}</span><span>${name}</span><span>${status}</span></div>`;
export const application = (t, picture) => `${start(picture, 'm-app')}<div class="m-side">${place(picture, 'surface', 216)}<b>${t.orders}</b><span class="on">${t.allOrders}</span><span>${t.customers}</span><span>${t.reports}</span></div>
<div class="m-main"><div class="m-tools"><span class="m-field">${t.search}</span>${button(t.newOrder)}</div>
<div class="m-table"><div class="m-row m-head"><span>${t.order}</span><span>${t.customer}</span><span>${t.status}</span></div>
${row(1041, 'A. Rivera', pill(t.paid, 'success'))}${row(1042, 'L. Chen', pill(t.pending, 'warning'), 'selected')}${row(1043, 'S. Okafor', pill(t.failed, 'error'))}</div>
<p>${t.count}</p>${button(t.delete, 'error')} ${button(t.approve, 'success')}</div></div>`;

export const slide = (t, picture) => `${start(picture, 'm-slide')}<h3>${t.slideTitle}</h3>${place(picture, 'surface')}<div class="m-body"><ul>${t.points.map((point) => `<li>${point}</li>`).join('')}</ul>${bars}</div><div class="m-foot"><span>${t.review}</span><span>7</span></div></div>`;
