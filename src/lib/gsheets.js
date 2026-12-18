// Koneksi Google Sheets tanpa server: membaca tab lewat endpoint Visualization (gviz) format JSON.
// Syarat: spreadsheet dibagikan "Siapa saja yang memiliki link: Pelihat". Nilai angka & tanggal dibaca mentah (bukan teks berformat),
// sehingga tidak terpengaruh pengaturan bahasa/lokal spreadsheet.
import { mergeParts, parseWorkbook } from './excelImport.js';
import { TABLES } from '../data/schemas.js';

export const SHEETS = ['units', 'penjualan', 'pembelian', 'produksi', 'bop', 'kas', 'lainnya', 'neraca', 'target'].map((k) => TABLES[k].sheet);
export const REQUIRED = [TABLES.units.sheet, TABLES.penjualan.sheet];
const pad = (n) => String(n).padStart(2, '0');

export function extractSheetId(input) {
  const s = String(input || '').trim();
  if (/\/d\/e\//.test(s)) return { error: 'Tautan “Publikasikan ke web” (…/d/e/…) tidak didukung. Gunakan tautan Bagikan (…/d/<ID>/edit) dengan akses “Siapa saja yang memiliki link”.' };
  const m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m) return { id: m[1] };
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return { id: s };
  return { error: 'Tautan/ID spreadsheet tidak dikenali.' };
}

export const gvizUrl = (id, sheet) => `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(sheet)}`;

// Respons gviz -> array-of-arrays [header, ...baris]
export function parseGviz(text) {
  const t = String(text);
  if (t.trimStart().startsWith('<')) throw new Error('Spreadsheet tidak dapat diakses publik (ubah akses menjadi “Siapa saja yang memiliki link: Pelihat”).');
  const i = t.indexOf('{'); const j = t.lastIndexOf('}');
  if (i < 0 || j < 0) throw new Error('Respons Google Sheets tidak dikenali.');
  const obj = JSON.parse(t.slice(i, j + 1));
  if (obj.status === 'error') throw new Error(obj.errors?.[0]?.detailed_message || obj.errors?.[0]?.message || 'Google Sheets menolak permintaan.');
  const cols = obj.table.cols.map((c) => c.label || '');
  if (!cols.some(Boolean)) throw new Error('Baris header tidak terbaca (baris 1 harus berisi nama kolom).');
  const conv = (c) => {
    if (!c || c.v == null) return null;
    if (typeof c.v === 'string' && /^Date\(/.test(c.v)) { const [y, mo, d] = c.v.slice(5, -1).split(',').map(Number); return `${y}-${pad(mo + 1)}-${pad(d)}`; }
    return c.v;
  };
  const rows = obj.table.rows.map((r) => { const a = (r.c || []).map(conv); while (a.length < cols.length) a.push(null); return a; });
  return [cols, ...rows];
}

// Ambil satu spreadsheet (semua tab template) -> { data, warnings, sheets:[{name, ok, rows, error}] }
export async function fetchSource(XLSX, src, { fetchImpl = fetch, existingUnits = [], timeoutMs = 25000 } = {}) {
  const ex = extractSheetId(src.url);
  if (ex.error) throw new Error(ex.error);
  const wb = { SheetNames: [], Sheets: {} };
  const sheets = await Promise.all(SHEETS.map(async (name) => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), timeoutMs);
      const res = await fetchImpl(gvizUrl(ex.id, name), { signal: ctl.signal }); clearTimeout(to);
      if (!res.ok) throw new Error(`HTTP ${res.status}${res.status === 404 || res.status === 400 ? ' (tab tidak ditemukan atau spreadsheet tidak publik)' : ''}`);
      const aoa = parseGviz(await res.text());
      wb.SheetNames.push(name); wb.Sheets[name] = XLSX.utils.aoa_to_sheet(aoa);
      return { name, ok: true, rows: aoa.length - 1 };
    } catch (e) {
      const msg = e.name === 'AbortError' ? 'waktu habis' : e.message === 'Failed to fetch' ? 'koneksi diblokir/gagal (CORS, jaringan, atau pratinjau Claude)' : e.message;
      return { name, ok: false, rows: 0, error: msg };
    }
  }));
  const failedReq = sheets.filter((s) => REQUIRED.includes(s.name) && !s.ok);
  if (failedReq.length) throw new Error(`Tab wajib gagal dibaca: ${failedReq.map((s) => `${s.name} (${s.error})`).join('; ')}`);
  const { data, warnings } = parseWorkbook(XLSX, wb, { existingUnits });
  sheets.filter((s) => !s.ok).forEach((s) => warnings.push(`Tab ${s.name} tidak terbaca: ${s.error}`));
  return { data, warnings, sheets };
}

// Sinkronkan seluruh sumber aktif. Semua-atau-tidak-sama-sekali: bila satu sumber gagal, data lama dipertahankan.
export async function syncAll(XLSX, sources, opts = {}) {
  const active = sources.filter((s) => s.aktif);
  const reports = []; const parts = []; let units = [];
  for (const src of active) {
    try {
      const r = await fetchSource(XLSX, src, { ...opts, existingUnits: units });
      parts.push(r.data); units = mergeParts([...parts]).units;
      reports.push({ id: src.id, nama: src.nama, ok: true, sheets: r.sheets, warnings: r.warnings, counts: Object.fromEntries(Object.entries(r.data).map(([k, v]) => [k, v.length])) });
    } catch (e) { reports.push({ id: src.id, nama: src.nama, ok: false, error: e.message, sheets: [], warnings: [] }); }
  }
  const ok = reports.length > 0 && reports.every((r) => r.ok);
  return { ok, reports, data: ok ? mergeParts(parts) : null, simulasi: active.some((s) => s.simulasi) };
}
