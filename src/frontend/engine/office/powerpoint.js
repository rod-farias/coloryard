// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors used in the slides, with what they take from their layout and master.
import { FILL } from './count.js';
import { Drawing, linked } from './drawing.js';
import { allRelated, related } from './parts.js';
import { all, child } from './xml.js';

const TITLES = ['title', 'ctrTitle'], OTHERS = ['dt', 'ftr', 'sldNum'];
const typeOf = (type = 'body') => (TITLES.includes(type) ? 'title' : OTHERS.includes(type) ? type : 'body');
const holder = (shape) => child(shape, 'nvSpPr', 'nvPr', 'ph')?.attrs;

export async function presentation(read, main, count) {
  const styles = await related(read.zip, main, 'tableStyles'), tableStyles = styles && await read(styles);
  for (const path of await allRelated(read.zip, main, 'slide')) {
    const layoutPath = await related(read.zip, path, 'slideLayout');
    const masterPath = layoutPath && await related(read.zip, layoutPath, 'slideMaster');
    const [slide, layout, master] = [child(await read(path), 'sld'), child(await read(layoutPath), 'sldLayout'), child(await read(masterPath), 'sldMaster')];
    const theme = await read.theme(masterPath ?? main) ?? await read.theme(main) ?? {};
    const drawing = new Drawing(count, theme, { ...child(master, 'clrMap')?.attrs, ...child(slide, 'clrMapOvr', 'overrideClrMapping')?.attrs });

    const background = [slide, layout, master].map((part) => child(part, 'cSld', 'bg')).find(Boolean);
    const reference = drawing.color(child(background, 'bgRef'));
    count.addAll(drawing.fill(child(background, 'bgPr')) ?? [reference].filter(Boolean), FILL, 'background');

    // What the layout and the master draw is seen in the slide, but not their placeholders.
    const decoration = (shape) => (holder(shape) ? false : null);
    if (slide?.attrs.showMasterSp !== '0') {
      drawing.walk(layout, tableStyles, decoration);
      if (layout?.attrs.showMasterSp !== '0') drawing.walk(master, tableStyles, decoration);
    }
    const holders = (part) => [...all(part, ['sp'])].filter(holder);
    const inLayout = holders(layout), inMaster = holders(master);
    drawing.walk(slide, tableStyles, (shape) => {
      const own = holder(shape);
      if (!own) return null;
      const model = inLayout.find((other) => own.idx !== undefined && holder(other).idx === own.idx) ?? inLayout.find((other) => typeOf(holder(other).type) === typeOf(own.type));
      const type = typeOf(own.type ?? holder(model)?.type);
      const like = [model, inMaster.find((other) => typeOf(holder(other).type) === type)].filter(Boolean);
      const lists = like.map((other) => child(other, 'txBody', 'lstStyle'));
      lists.push(child(master, 'txStyles', { title: 'titleStyle', body: 'bodyStyle' }[type] ?? 'otherStyle'));
      return { like, text: (level) => lists.reduce((found, list) => found ?? drawing.listStyle(list, level), undefined) };
    });
    await linked(read, path, drawing);
  }
}
