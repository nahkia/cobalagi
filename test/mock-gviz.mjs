// Membuat respons palsu gaya Google Sheets (gviz JSON) dari file Excel contoh, untuk pengujian tanpa internet.
import * as XLSX from 'xlsx';
import fs from 'node:fs';

export function buildMock(xlsxPath, { rename = null, scale = 1 } = {}) {
  const wb = XLSX.read(fs.readFileSync(xlsxPath), { type: 'buffer', cellDates: true });
  const out = {};
  wb.SheetNames.forEach((name) => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null, raw: true, cellDates: true });
    const hdr = rows[0];
    const body = rows.slice(1).filter((r) => r.some((c) => c != null));
    const sc = (r, idxs) => r.map((c, i) => (idxs.includes(i) && typeof c === 'number' ? Math.round(c * scale) : c));
    const data = body.map((r) => {
      let x = r;
      if (scale !== 1) { if (name.startsWith('02')) x = sc(r, [4, 6, 8, 9, 10]); if (name.startsWith('04')) x = sc(r, [3, 5, 7, 9, 10, 11]); }
      if (rename) x = x.map((c) => (typeof c === 'string' ? c.replace('TAZ Contoh', rename.nama).replace('TAZ001', rename.kode).replace('Jawa Barat', rename.wilayah) : c));
      return x;
    });
    const cols = hdr.map((h, i) => ({ id: String.fromCharCode(65 + i), label: String(h ?? ''), type: 'string' }));
    const trows = data.map((r) => ({ c: r.map((v) => (v == null ? null : v instanceof Date ? (() => { const d = new Date(v.getTime() + 12 * 3600e3); return { v: `Date(${d.getUTCFullYear()},${d.getUTCMonth()},${d.getUTCDate()})` }; })() : { v })) }));
    out[name] = `/*O_o*/\ngoogle.visualization.Query.setResponse(${JSON.stringify({ version: '0.6', reqId: '0', status: 'ok', table: { cols, rows: trows } })});`;
  });
  return out;
}
