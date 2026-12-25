// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small Office files with colors used in known places, as lists of parts, for the tests.
export const rels = (list) => `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${kind}" Target="${target}"/>`).join('')}</Relationships>`;
export const theme = (...hexes) => `<a:theme xmlns:a="x"><a:themeElements><a:clrScheme name="Test"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>${['dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']
  .map((slot, i) => `<a:${slot}><a:srgbClr val="${hexes[i]}"/></a:${slot}>`).join('')}</a:clrScheme></a:themeElements></a:theme>`;
const OWN_THEME = theme('63219C', 'FFFFFF', '7B2CBF', 'CF840D', '0B6E4F', 'DA5788', '0095DB', 'A21C10', '7B2CBF', '653E00');
const slot = (name) => `<a:solidFill><a:schemeClr val="${name}"/></a:solidFill>`, own = (hex) => `<a:solidFill><a:srgbClr val="${hex}"/></a:solidFill>`;
const shape = (props, text = '', ph = '', style = '') => `<p:sp><p:nvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${props}</p:spPr>${style}<p:txBody><a:lstStyle/>${text}</p:txBody></p:sp>`;
const line = (props, text) => `<a:p><a:r><a:rPr>${props}</a:rPr><a:t>${text}</a:t></a:r></a:p>`;
const slides = (name, body, extra = '') => `<p:${name} ${extra}><p:cSld>${body}</p:cSld>`;
export const deck = [
  ['_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml']])],
  ['ppt/presentation.xml', '<p:presentation/>'],
  ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['slide', 'slides/slide1.xml'], ['theme', 'theme/theme1.xml']])],
  ['ppt/theme/theme1.xml', OWN_THEME],
  ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['theme', '../theme/theme1.xml']])],
  ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
  ['ppt/slides/_rels/slide1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['chart', '../charts/chart1.xml'], ['diagramDrawing', '../diagrams/drawing1.xml']])],
  // A piece of a colorful SmartArt, as PowerPoint writes it: it paints #14b8b7.
  ['ppt/diagrams/drawing1.xml', '<dsp:drawing><dsp:spTree><dsp:sp><dsp:spPr><a:solidFill><a:srgbClr val="196B24"><a:hueOff val="3087872"/><a:satOff val="18534"/><a:lumOff val="14119"/><a:alphaOff val="0"/></a:srgbClr></a:solidFill></dsp:spPr></dsp:sp></dsp:spTree></dsp:drawing>'],
  // A background, a band that every slide shows, and the color of the titles.
  ['ppt/slideMasters/slideMaster1.xml', slides('sldMaster', `<p:bg><p:bgPr>${slot('bg1')}</p:bgPr></p:bg><p:spTree>${shape(own('112233'))}${shape(own('ABCDEF'), line(own('ABCDEF'), 'Click to edit'), '<p:ph type="body"/>')}</p:spTree>`)
    + `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2"/><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr>${slot('accent3')}</a:defRPr></a:lvl1pPr></p:titleStyle></p:txStyles></p:sldMaster>`],
  ['ppt/slideLayouts/slideLayout1.xml', slides('sldLayout', `<p:spTree>${shape('', '', '<p:ph type="ctrTitle"/>')}</p:spTree>`) + '</p:sldLayout>'],
  ['ppt/slides/slide1.xml', slides('sld', `<p:spTree>${[
    shape('', line('', 'The title'), '<p:ph type="ctrTitle"/>'),
    // Fill, line and text from the style, as in a shape just drawn in PowerPoint.
    shape('', line('', 'New'), '', '<p:style><a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="50000"/></a:schemeClr></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>'),
    shape(own('E63946') + '<a:ln><a:noFill/></a:ln>', line(own('E63946'), 'One') + line(own('E63946'), ' ')),
    shape('<a:solidFill><a:srgbClr val="FEDCBA"><a:alpha val="20000"/></a:srgbClr></a:solidFill>'),
    // The outline of no width does not count.
    shape(own('E63946') + `<a:ln w="0">${own('203864')}</a:ln>`),
  ].join('')}</p:spTree>`) + '</p:sld>'],
  ['ppt/charts/chart1.xml', `<c:chartSpace><c:ser><c:spPr>${slot('accent2')}</c:spPr></c:ser><c:ser><c:spPr><a:ln>${own('2A9D8F')}</a:ln></c:spPr></c:ser></c:chartSpace>`],
];
const run = (props, text) => `<w:r><w:rPr>${props}</w:rPr><w:t>${text}</w:t></w:r>`;
export const letter = [
  ['_rels/.rels', rels([['officeDocument', 'word/document.xml']])],
  ['word/_rels/document.xml.rels', rels([['styles', 'styles.xml'], ['theme', 'theme/theme1.xml'], ['header', 'header1.xml']])],
  ['word/theme/theme1.xml', OWN_THEME],
  ['word/styles.xml', `<w:styles><w:style w:type="paragraph" w:default="1" w:styleId="Normal"/><w:style w:type="paragraph" w:styleId="Heading1"><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="123456" w:themeColor="accent1" w:themeShade="BF"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:basedOn w:val="Heading1"/></w:style>
    <w:style w:type="table" w:styleId="Grid"><w:tblStylePr w:type="firstRow"><w:rPr><w:color w:val="FFFFFF" w:themeColor="background1"/></w:rPr><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="123456" w:themeFill="accent2"/></w:tcPr></w:tblStylePr><w:tblStylePr w:type="lastRow"><w:tcPr><w:shd w:fill="ABCDEF"/></w:tcPr></w:tblStylePr></w:style></w:styles>`],
  ['word/header1.xml', `<w:hdr><w:p>${run('<w:color w:val="2A9D8F"/>', 'Header')}</w:p></w:hdr>`],
  ['word/document.xml', `<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${run('', 'A heading')}</w:p><w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${run('', 'Another')}</w:p>
    <w:p>${run('', 'Plain, ')}${run('<w:color w:val="E63946"/><w:highlight w:val="yellow"/>', 'red')}${run('<w:color w:val="E63946"/>', ' and more red')}</w:p>
    <w:tbl><w:tblPr><w:tblStyle w:val="Grid"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0"/></w:tblPr><w:tr><w:tc><w:tcPr><w:shd w:fill="E63946"/></w:tcPr><w:p>${run('', 'White by the style')}</w:p></w:tc><w:tc><w:p>${run('<w:color w:val="2A9D8F"/>', 'Its own')}</w:p></w:tc></w:tr><w:tr><w:tc><w:p>${run('', 'Plain')}</w:p></w:tc></w:tr></w:tbl></w:body></w:document>`],
];
export const table = [
  ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
  ['xl/workbook.xml', '<workbook/>'],
  ['xl/_rels/workbook.xml.rels', rels([['worksheet', 'worksheets/sheet1.xml'], ['theme', 'theme/theme1.xml'], ['styles', 'styles.xml']])],
  ['xl/theme/theme1.xml', OWN_THEME],
  ['xl/styles.xml', '<styleSheet><fonts><font><color theme="1"/></font><font><color rgb="FFE63946"/></font></fonts><fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor theme="4" tint="0.4"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor indexed="17"/></patternFill></fill><fill><patternFill patternType="lightGray"><fgColor rgb="FF880E4F"/><bgColor rgb="FFF8BBD0"/></patternFill></fill></fills>'
    + '<borders><border><left/></border><border><left style="thin"><color rgb="FF827717"/></left><right style="thin"><color rgb="FF827717"/></right><top style="thin"><color auto="1"/></top><bottom><color rgb="FFABCDEF"/></bottom></border></borders>'
    + '<cellStyleXfs><xf fontId="1" fillId="3"/></cellStyleXfs><cellXfs><xf fontId="0" fillId="0"/><xf fontId="1" fillId="2"/><xf fontId="0" fillId="3"/><xf fontId="0" fillId="4"/><xf fontId="0" fillId="0" borderId="1"/></cellXfs></styleSheet>'],
  // Four painted cells with red text, one green without text and one plain. Below, one with
  // a pattern, one with borders and four headings of a table, one with red text of its own.
  ['xl/worksheets/sheet1.xml', `<worksheet><sheetData><row>${[1, 2, 3, 4].map((n) => `<c r="A${n}" s="1"><v>${n}</v></c>`).join('')}<c r="A5" s="2"/><c r="A6"><v>6</v></c></row><row><c r="A7" s="3"/><c r="B7" s="4"/></row><row><c r="Z9"><v>1</v></c><c r="AA9"><v>2</v></c><c r="AB9"><v>3</v></c><c r="AC9" s="1"><v>4</v></c></row></sheetData></worksheet>`],
  ['xl/worksheets/_rels/sheet1.xml.rels', rels([['table', '../tables/table1.xml']])],
  ['xl/tables/table1.xml', '<table ref="Z9:AC12"><tableColumns count="4"/><tableStyleInfo name="TableStyleMedium3" showRowStripes="1"/></table>'],
];
