// Parser Excel/CSV -> dataset. Murni (tanpa DOM) sehingga dapat dipakai di browser maupun Node (scripts/test).
import { TABLES } from '../data/schemas.js';

let _id = 0;
export const newId = (p = 'r') => `${p}${Date.now().toString(36)}${(_id++).toString(36)}`;

export function toISO(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) {
    // Excel menyimpan tanggal lokal; gunakan komponen UTC agar tidak bergeser zona waktu
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  }
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400 * 1000)); return d.toISOString().slice(0, 10); }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

const BULAN = { januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06', juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12' };
export function toPeriode(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date || typeof v === 'number') return toISO(v)?.slice(0, 7) ?? null;
  const s = String(v).trim();
  if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
  const m = s.toLowerCase().match(/([a-z]+)\s+(\d{4})/);
  if (m && BULAN[m[1]]) return `${m[2]}-${BULAN[m[1]]}`;
  return null;
}

// Angka toleran format lokal: "1.093.500", "1,093,500", "Rp 4.500", "60%", "(1.000)"
export function toNum(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  let s = String(v).trim().replace(/^rp\.?\s*/i, '').replace(/\s/g, '');
  let pc = false; let neg = false;
  if (s.endsWith('%')) { pc = true; s = s.slice(0, -1); }
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/^[-−]/.test(s)) { neg = true; s = s.slice(1); }
  const hasC = s.includes(','); const hasD = s.includes('.');
  if (hasC && hasD) { const dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'; const th = dec === ',' ? '.' : ','; s = s.split(th).join('').replace(dec, '.'); }
  else if (hasC) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (hasD && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s); if (Number.isNaN(n)) return NaN;
  return (neg ? -n : n) / (pc ? 100 : 1);
}

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const isEmptyRow = (r) => r.every((c) => c == null || c === '');

function sheetRows(XLSX, ws) {
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, cellDates: true });
}

// Ubah baris-baris tabel (header di baris 1) menjadi objek per skema
function parseTable(XLSX, ws, tableKey, ctx) {
  const def = TABLES[tableKey];
  const rows = sheetRows(XLSX, ws);
  if (!rows.length) return [];
  const header = rows[0].map(norm);
  const idx = {};
  def.fields.forEach((f) => { const i = header.indexOf(norm(f.h)); if (i >= 0) idx[f.k] = i; });
  const missing = def.fields.filter((f) => idx[f.k] == null && !f.optional && !f.ro).map((f) => f.h);
  if (missing.length) ctx.warn(`Sheet ${def.sheet}: kolom tidak ditemukan: ${missing.join(', ')}`);
  if (Object.keys(idx).length < def.fields.filter((f) => !f.optional && !f.ro).length / 2) { ctx.warn(`Sheet ${def.sheet}: header tidak sesuai template, sheet dilewati`); return []; }
  const out = [];
  rows.slice(1).forEach((r, n) => {
    if (isEmptyRow(r)) return;
    const o = { id: newId(tableKey[0]) };
    def.fields.forEach((f) => {
      const v = idx[f.k] != null ? r[idx[f.k]] : null;
      if (f.t === 'date') o[f.k] = toISO(v);
      else if (f.k === 'periode') o[f.k] = toPeriode(v);
      else if (f.t === 'number') { const n = toNum(v); o[f.k] = n == null ? (f.optional ? null : 0) : n; }
      else if (f.t === 'unit') o[f.k] = ctx.unitKode(v);
      else if (f.k === 'antarunit') o[f.k] = norm(v) === 'ya';
      else o[f.k] = v == null ? '' : String(v);
    });
    if (def.fields.some((f) => f.t === 'date' && f.req && !o[f.k])) { ctx.warn(`Sheet ${def.sheet} baris ${n + 2}: tanggal tidak valid, baris dilewati`); return; }
    if (def.fields.some((f) => f.t === 'number' && !f.optional && Number.isNaN(o[f.k]))) { ctx.warn(`Sheet ${def.sheet} baris ${n + 2}: angka tidak valid, baris dilewati`); return; }
    out.push(o);
  });
  return out;
}

// Sheet vertikal 08 (laba rugi) & 09 (neraca): Pos | Nilai | Catatan (+ opsional Unit Usaha, Periode)
function parseVertical(XLSX, ws) {
  const rows = sheetRows(XLSX, ws);
  const header = (rows[0] || []).map(norm);
  const iU = header.indexOf('unit usaha'); const iP = header.indexOf('periode');
  const groups = new Map();
  rows.slice(1).forEach((r) => {
    if (isEmptyRow(r) || r[0] == null) return;
    const key = `${iU >= 0 ? r[iU] : ''}|${iP >= 0 ? r[iP] : ''}`;
    if (!groups.has(key)) groups.set(key, { unit: iU >= 0 ? r[iU] : null, periode: iP >= 0 ? r[iP] : null, items: {} });
    groups.get(key).items[norm(r[0])] = r[1];
  });
  return [...groups.values()];
}

export function parseWorkbook(XLSX, wb, { existingUnits = [] } = {}) {
  const warnings = [];
  const ctx = { warn: (m) => warnings.push(m) };
  const result = { units: [], penjualan: [], pembelian: [], produksi: [], bop: [], kas: [], lainnya: [], neraca: [], target: [] };
  const sheet = (name) => wb.Sheets[wb.SheetNames.find((n) => n === name || n.startsWith(name.slice(0, 2)))];

  // 1. Master unit dulu agar nama unit dapat dipetakan ke kode
  const wsU = sheet(TABLES.units.sheet);
  const byName = new Map(); const byKode = new Map();
  [...existingUnits].forEach((u) => { byName.set(norm(u.nama), u.kode); byKode.set(norm(u.kode), u.kode); });
  ctx.unitKode = (v) => {
    if (v == null || v === '') return '';
    const k = norm(v);
    if (byKode.has(k)) return byKode.get(k);
    if (byName.has(k)) return byName.get(k);
    const kode = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'UNIT';
    ctx.warn(`Unit "${v}" belum ada di Master Unit; dibuat otomatis dengan kode ${kode}.`);
    result.units.push({ id: newId('u'), kode, nama: String(v), wilayah: '', klaster: '', manager: '', status: 'Aktif' });
    byName.set(k, kode); byKode.set(norm(kode), kode);
    return kode;
  };
  if (wsU) {
    parseTable(XLSX, wsU, 'units', { warn: ctx.warn, unitKode: (v) => v }).forEach((u) => {
      if (!u.kode) return;
      result.units.push(u); byName.set(norm(u.nama), u.kode); byKode.set(norm(u.kode), u.kode);
    });
  }
  ['penjualan', 'pembelian', 'produksi', 'bop', 'kas', 'target'].forEach((t) => {
    const ws = sheet(TABLES[t].sheet);
    if (ws) result[t] = parseTable(XLSX, ws, t, ctx); else warnings.push(`Sheet ${TABLES[t].sheet} tidak ditemukan.`);
  });
  // periode & unit default untuk sheet vertikal (satu unit)
  const defUnit = result.units[0]?.kode || existingUnits[0]?.kode || '';
  const lastDate = [...result.penjualan.map((r) => r.tanggal)].filter(Boolean).sort().pop();
  const defPeriode = lastDate ? lastDate.slice(0, 7) : null;

  const ws08 = sheet(TABLES.lainnya.sheet);
  if (ws08) parseVertical(XLSX, ws08).forEach((g) => {
    const periode = toPeriode(g.periode) || defPeriode;
    const unit = g.unit ? ctx.unitKode(g.unit) : defUnit;
    const it = g.items;
    if (!periode || !unit) { warnings.push('Sheet 08: periode/unit tidak dapat ditentukan.'); return; }
    result.lainnya.push({
      id: newId('l'), periode, unit,
      bebanOperasional: (toNum(it['beban operasional']) ?? 0),
      pendapatanLain: (toNum(it['pendapatan lain-lain']) ?? 0),
      bebanLain: toNum(it['beban lain-lain']),
      bebanPajak: toNum(it['beban pajak']),
      referensi: { // nilai hasil hitung di file sumber, hanya untuk validasi silang
        penjualanBersih: it['penjualan bersih'], hppPenjualan: it['estimasi hpp penjualan'], labaKotor: it['laba kotor'],
        labaSebelumPajak: it['laba bersih sebelum pajak'], bahanTerpakai: it['bahan baku terpakai'], biayaProduksi: it['biaya produksi harian'],
      },
    });
  });
  const ws09 = sheet(TABLES.neraca.sheet);
  if (ws09) parseVertical(XLSX, ws09).forEach((g) => {
    const it = g.items; const unit = g.unit ? ctx.unitKode(g.unit) : defUnit;
    const tanggal = toISO(g.periode) || (defPeriode ? `${defPeriode}-${String(new Date(+defPeriode.slice(0, 4), +defPeriode.slice(5), 0).getDate()).padStart(2, '0')}` : null);
    if (!unit || !tanggal) { warnings.push('Sheet 09: tanggal/unit neraca tidak dapat ditentukan.'); return; }
    result.neraca.push({
      id: newId('n'), unit, tanggal,
      kas: (toNum(it['kas dan setara kas']) ?? 0), piutang: (toNum(it['piutang usaha']) ?? 0), persediaan: (toNum(it['persediaan']) ?? 0),
      asetTetap: (toNum(it['aset tetap bersih']) ?? 0), utangUsaha: (toNum(it['utang usaha']) ?? 0), pinjaman: (toNum(it['pinjaman']) ?? 0),
      ekuitasLain: (toNum(it['ekuitas lainnya']) ?? 0), labaBerjalan: (toNum(it['laba bersih periode berjalan']) ?? 0),
      referensi: { totalAset: it['total aset'], totalKewajiban: it['total kewajiban'], totalEkuitas: it['total ekuitas'] },
    });
  });
  // target: periode teks "Januari 2026" -> 2026-01, persen disimpan sebagai pecahan
  result.target.forEach((t) => { if (!t.periode) t.periode = defPeriode; });
  return { data: result, warnings };
}

export function parseCsv(XLSX, text, tableKey, existingUnits = []) {
  const wb = XLSX.read(text, { type: 'string', cellDates: true, raw: true });
  const name = TABLES[tableKey].sheet;
  const fake = { SheetNames: [name], Sheets: { [name]: wb.Sheets[wb.SheetNames[0]] } };
  const { data, warnings } = parseWorkbook(XLSX, fake, { existingUnits });
  return { data: { [tableKey]: data[tableKey], units: data.units }, warnings };
}

// Gabungkan hasil beberapa spreadsheet (satu per unit atau lebih) menjadi satu dataset
export function mergeParts(parts) {
  const out = { units: [], penjualan: [], pembelian: [], produksi: [], bop: [], kas: [], lainnya: [], neraca: [], target: [] };
  const seen = new Set();
  parts.forEach((p) => Object.keys(out).forEach((k) => (p[k] || []).forEach((r) => {
    if (k === 'units') { if (seen.has(r.kode)) return; seen.add(r.kode); }
    out[k].push(r);
  })));
  return out;
}
