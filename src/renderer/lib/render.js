/* KSzOF-SOSW – zamiana modelu dokumentu (ocena.buildModel) na plik DOCX oraz HTML (podgląd i druk do PDF). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('jszip'));
  else (root.KS = root.KS || {}).render = factory(root.JSZip);
})(typeof self !== 'undefined' ? self : this, function (JSZip) {
'use strict';

const FONT_FALLBACK = {
  'Times New Roman': "'Times New Roman', 'Liberation Serif', Tinos, 'Nimbus Roman', serif",
  Cambria: "Cambria, Caladea, 'Times New Roman', 'Liberation Serif', serif",
  Calibri: "Calibri, Carlito, 'Segoe UI', 'Liberation Sans', Arial, sans-serif",
  Arial: "Arial, 'Liberation Sans', Helvetica, sans-serif"
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cm = (v) => Math.round(v * 567); // twipy

// Wspólne parametry akapitu zależne od rodzaju (w punktach).
function paraStyle(b, f) {
  const base = { size: f.size, before: 0, after: 0, line: 1, indentFirst: 0, left: 0, hanging: 0, keepNext: false };
  switch (b.kind) {
    case 'meta': return { ...base, after: b.spaceAfter || 0 };
    case 'title': return { ...base, size: f.size + 2, before: 12, after: 2, keepNext: true };
    case 'subtitle': return { ...base, size: f.size - 1, after: 16, keepNext: true };
    case 'subheading': return { ...base, before: 8, after: 2, keepNext: true };
    case 'note': return { ...base, size: f.size - 2, before: 2, after: 6, line: 1.1 };
    case 'teamrow': return { ...base, before: 10, line: 1.15, tab: 9 };
    case 'field': return { ...base, after: 3, line: 1.15 };
    case 'heading': return { ...base, before: 14, after: 4, keepNext: true };
    case 'body': return { ...base, after: 4, line: f.lineSpacing, indentFirst: f.indent ? 1.25 : 0 };
    case 'bullet': return { ...base, after: 2, line: f.lineSpacing, left: 1.25, hanging: 0.6 };
    case 'sign': return { ...base, before: b.first ? 44 : 0, left: 8.5, keepNext: true };
    case 'footnote': return { ...base, size: f.size - 2, before: b.first ? 28 : 0 };
    default: return base;
  }
}

// ───────────────────────────── DOCX ─────────────────────────────

function runXml(r, st, font) {
  const sz = Math.round(st.size * 2);
  const props = `<w:rPr><w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:cs="${esc(font)}" w:eastAsia="${esc(font)}"/>${r.bold ? '<w:b/><w:bCs/>' : ''}${r.italic ? '<w:i/><w:iCs/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="pl-PL"/></w:rPr>`;
  return `<w:r>${props}<w:t xml:space="preserve">${esc(r.text)}</w:t></w:r>`;
}

function paraXml(b, f) {
  const st = paraStyle(b, f);
  const ind = [];
  if (st.left) ind.push(`w:left="${cm(st.left)}"`);
  if (st.hanging) ind.push(`w:hanging="${cm(st.hanging)}"`);
  if (st.indentFirst) ind.push(`w:firstLine="${cm(st.indentFirst)}"`);
  const tabs = st.tab ? `<w:tabs><w:tab w:val="left" w:pos="${cm(st.tab)}"/></w:tabs>` : '';
  const pPr = `<w:pPr>${b.pageBreak ? '<w:pageBreakBefore/>' : ''}${tabs}${st.keepNext ? '<w:keepNext/><w:keepLines/>' : ''}<w:spacing w:before="${Math.round(st.before * 20)}" w:after="${Math.round(st.after * 20)}" w:line="${Math.round(st.line * 240)}" w:lineRule="auto"/>${ind.length ? `<w:ind ${ind.join(' ')}/>` : ''}<w:jc w:val="${b.align || 'left'}"/></w:pPr>`;
  let runs = b.runs.map((r) => (r.text.startsWith('\t') ? '<w:r><w:tab/></w:r>' + runXml({ ...r, text: r.text.slice(1) }, st, f.font) : runXml(r, st, f.font))).join('');
  if (b.kind === 'bullet') runs = runXml({ text: '–' }, st, f.font) + '<w:r><w:tab/></w:r>' + runs;
  return `<w:p>${pPr}${runs}</w:p>`;
}

// Tabela: { kind:'table', rows:[[…]], widths:[%], header, lastBold }
function tableXml(b, f, pageTw) {
  const total = pageTw;
  const widths = (b.widths || b.rows[0].map(() => 100 / b.rows[0].length)).map((w) => Math.round((w / 100) * total));
  const sz = Math.round((f.size - 2) * 2);
  const border = '<w:top w:val="single" w:sz="4" w:color="808080"/><w:left w:val="single" w:sz="4" w:color="808080"/><w:bottom w:val="single" w:sz="4" w:color="808080"/><w:right w:val="single" w:sz="4" w:color="808080"/><w:insideH w:val="single" w:sz="4" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:color="808080"/>';
  const rows = b.rows.map((r, ri) => {
    const head = b.header && ri === 0;
    const bold = head || (b.lastBold && ri === b.rows.length - 1);
    const cells = r.map((c, ci) => `<w:tc><w:tcPr><w:tcW w:w="${widths[ci]}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E7ECF2"/>' : ''}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr>${ri < b.rows.length - 1 ? '<w:keepNext/>' : ''}<w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/><w:jc w:val="${ci === 0 ? 'left' : 'center'}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${esc(f.font)}" w:hAnsi="${esc(f.font)}" w:cs="${esc(f.font)}"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${esc(c)}</w:t></w:r></w:p></w:tc>`).join('');
    return `<w:tr>${head ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>'}${cells}</w:tr>`;
  }).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows}</w:tbl><w:p><w:pPr><w:spacing w:after="60"/></w:pPr></w:p>`;
}

async function renderDocx(model, meta = {}) {
  const f = model.format;
  const m = cm(f.marginCm);
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${NS}><w:body>${model.blocks.map((b) => (b.kind === 'table' ? tableXml(b, f, 11906 - 2 * m) : paraXml(b, f))).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${m}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(f.font)}" w:hAnsi="${esc(f.font)}" w:cs="${esc(f.font)}" w:eastAsia="${esc(f.font)}"/><w:sz w:val="${f.size * 2}"/><w:szCs w:val="${f.size * 2}"/><w:lang w:val="pl-PL" w:eastAsia="pl-PL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normalny"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`;
  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings ${NS}><w:defaultTabStop w:val="708"/><w:autoHyphenation w:val="0"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(meta.title || 'Ocena funkcjonowania ucznia')}</dc:title><dc:creator>${esc(meta.author || '')}</dc:creator><dc:language>pl-PL</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>`);
  zip.file('word/document.xml', document);
  zip.file('word/styles.xml', styles);
  zip.file('word/settings.xml', settings);
  zip.file('docProps/core.xml', core);
  return zip.generateAsync({ type: meta.type || (typeof Buffer !== 'undefined' ? 'nodebuffer' : 'uint8array'), compression: 'DEFLATE' });
}

// ───────────────────────────── HTML (PDF) ─────────────────────────────

function tableHtml(b, f) {
  const widths = b.widths || b.rows[0].map(() => 100 / b.rows[0].length);
  const rows = b.rows.map((r, ri) => {
    const head = b.header && ri === 0;
    const bold = head || (b.lastBold && ri === b.rows.length - 1);
    return `<tr>${r.map((c, ci) => `<${head ? 'th' : 'td'} style="width:${widths[ci]}%;text-align:${ci === 0 ? 'left' : 'center'};${bold ? 'font-weight:bold;' : ''}${head ? 'background:#e7ecf2;' : ''}">${esc(c)}</${head ? 'th' : 'td'}>`).join('')}</tr>`;
  }).join('');
  return `<table class="k-table" style="${b.rows.length <= 16 ? 'break-inside:avoid;' : ''}width:100%;border-collapse:collapse;font-size:${f.size - 2}pt;margin:4pt 0 6pt;table-layout:fixed">${rows}</table>`;
}

function paraHtml(b, f) {
  if (b.kind === 'table') return tableHtml(b, f);
  const st = paraStyle(b, f);
  const css = [
    `font-size:${st.size}pt`, `margin:${st.before}pt 0 ${st.after}pt ${st.left}cm`, `line-height:${(st.line * 1.15).toFixed(3)}`,
    `text-align:${b.align === 'both' ? 'justify' : b.align || 'left'}`
  ];
  if (st.indentFirst) css.push(`text-indent:${st.indentFirst}cm`);
  if (st.hanging) css.push(`text-indent:-${st.hanging}cm`);
  if (st.keepNext) css.push('break-after:avoid', 'break-inside:avoid');
  if (b.pageBreak) css.push('break-before:page');
  const run = (r) => { let t = esc(r.text.replace(/^\t/, '')); if (r.italic) t = `<i>${t}</i>`; if (r.bold) t = `<b>${t}</b>`; return t; };
  let inner = b.runs.map(run).join('');
  if (b.kind === 'teamrow') inner = b.runs.map((r, i) => (i === 0 ? `<span style="display:inline-block;min-width:${st.tab}cm">${esc(r.text)}</span>` : esc(r.text.replace(/^\t/, '')))).join('');
  if (b.kind === 'bullet') inner = `<span style="display:inline-block;width:${st.hanging}cm;text-indent:0">–</span>` + inner;
  return `<p class="k-${b.kind}" style="${css.join(';')}">${inner}</p>`;
}

function renderHtml(model, { title = 'Ocena funkcjonowania ucznia' } = {}) {
  const f = model.format;
  const font = FONT_FALLBACK[f.font] || `'${f.font}', serif`;
  return `<!DOCTYPE html><html lang="pl"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>
@page { size: A4; margin: ${f.marginCm}cm; }
html, body { margin: 0; padding: 0; background: #fff; }
body { font-family: ${font}; font-size: ${f.size}pt; color: #000; -webkit-print-color-adjust: exact; hyphens: none; }
p { margin: 0; orphans: 2; widows: 2; }
table.k-table td, table.k-table th { border: 0.6pt solid #808080; padding: 2pt 4pt; vertical-align: middle; }
table.k-table tr { break-inside: avoid; }
</style></head><body>${model.blocks.map((b) => paraHtml(b, f)).join('\n')}</body></html>`;
}

const renderBody = (model) => model.blocks.map((b) => paraHtml(b, model.format)).join('\n');

return { renderDocx, renderHtml, renderBody, paraStyle, FONT_FALLBACK, esc };
});
