// Excel (.xlsx) sin dependencias: un .xlsx es un zip (sin comprimir basta) con unas pocas hojas XML.
// Números y fechas van como números de verdad: Excel y Google Sheets los suman y filtran sin importar el idioma
// del equipo (un CSV se abre en una sola columna en el Excel en español, que separa con «;»).

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')     // eslint-disable-line no-control-regex -- caracteres que el XML no admite
const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))
// Excel cuenta los días desde el 30 de diciembre de 1899
const serial = iso => { const [y, m, d] = iso.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5 }

// Estilos (s=): 0 texto · 1 encabezado en negrita · 2 fecha · 3 plata (negativos en rojo) · 4 título
const STYLES = XML + `<styleSheet xmlns="${NS}">` +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0;[Red]-&quot;$&quot;#,##0"/></numFmts>' +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5F2EA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFB8B2A4"/></bottom><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

const cell = (ref, v, t, bold) => {
  if (v === '' || v == null) return ''
  if (t === 'date') return `<c r="${ref}" s="2"><v>${serial(v)}</v></c>`
  if (t === 'money') return `<c r="${ref}" s="3"><v>${Math.round(v)}</v></c>`
  return `<c r="${ref}" t="inlineStr"${bold ? ` s="${bold}"` : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`
}

/** Una tabla con encabezado fijo y filtros. `cols`: [{ h: 'Fecha', w: 12, t: 'date' | 'money' | 'text' }]. */
function tableSheet({ cols, rows }) {
  const head = `<row r="1">${cols.map((c, i) => cell(col(i) + 1, c.h, 'text', 1)).join('')}</row>`
  const body = rows.map((r, ri) => `<row r="${ri + 2}">${r.map((v, i) => cell(col(i) + (ri + 2), v, cols[i].t)).join('')}</row>`).join('')
  return XML + `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${head}${body}</sheetData><autoFilter ref="A1:${col(cols.length - 1)}${rows.length + 1}"/></worksheet>`
}

/** Hoja libre: filas de [texto, plata?]; `title` en grande arriba. */
function listSheet({ title, rows }) {
  const all = [[title, null, 4], [], ...rows]
  const body = all.map((r, ri) => `<row r="${ri + 1}">${cell('A' + (ri + 1), r[0], 'text', r[2])}${typeof r[1] === 'number' ? cell('B' + (ri + 1), r[1], 'money') : cell('B' + (ri + 1), r[1], 'text')}</row>`).join('')
  return XML + `<worksheet xmlns="${NS}"><cols><col min="1" max="1" width="38" customWidth="1"/><col min="2" max="2" width="18" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`
}

// ─── zip «store» (sin compresión): cabecera local + datos por archivo, directorio central y cierre ──
const enc = new TextEncoder()
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
function zip(files) {
  const out = [], dir = []
  let off = 0
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text), crc = crc32(data)
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true)   // UTF-8 · 1 ene 1980
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true)
    out.push(new Uint8Array(h.buffer), name, data)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true)
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true)
    dir.push(new Uint8Array(c.buffer), name)
    off += 30 + name.length + data.length
  }
  const size = dir.reduce((a, b) => a + b.length, 0)
  const e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true)
  return [...out, ...dir, new Uint8Array(e.buffer)]
}

/** Libro con varias hojas: [{ name, cols, rows } | { name, title, rows (lista) }]. Devuelve los bytes del .xlsx (partes para un Blob). */
export function workbook(sheets) {
  const files = sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, s.cols ? tableSheet(s) : listSheet(s)])
  const filters = sheets.map((s, i) => s.cols ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!$A$1:$${col(s.cols.length - 1)}$${s.rows.length + 1}</definedName>` : '').join('')
  return zip([
    ['[Content_Types].xml', XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
    ['_rels/.rels', XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', XML + `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filters ? `<definedNames>${filters}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...files,
  ])
}
