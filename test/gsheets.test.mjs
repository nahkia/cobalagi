import * as XLSX from 'xlsx';
import { buildMock } from './mock-gviz.mjs';
import { extractSheetId, syncAll } from '../src/lib/gsheets.js';
import { buildModel, defaultFilters } from '../src/lib/calc.js';
import { toNum } from '../src/lib/excelImport.js';

const SRC = process.env.XLSX_PATH || '/mnt/user-data/uploads/5438cb21-Template_Data_Dummy_Dashboard_Tempe_Januari_2026.xlsx';
let fail = 0; const ok = (n, c, d = '') => { if (!c) fail++; console.log(c ? 'OK  ' : 'GAGAL', n, d); };

ok('ID dari tautan edit', extractSheetId('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0').id === '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789');
ok('Tautan publish-to-web ditolak', !!extractSheetId('https://docs.google.com/spreadsheets/d/e/2PACX-1vABC/pubhtml').error);
ok('toNum format Indonesia', toNum('Rp 1.093.500') === 1093500 && toNum('1,093,500') === 1093500 && toNum('0,34') === 0.34 && toNum('60%') === 0.6 && toNum('(1.000)') === -1000);

const A = buildMock(SRC);
const B = buildMock(SRC, { rename: { nama: 'TAZ Bandung', kode: 'TAZ002', wilayah: 'Jawa Tengah' }, scale: 0.7 });
const files = { AAAAAAAAAAAAAAAAAAAAAAAA: A, BBBBBBBBBBBBBBBBBBBBBBBB: B };
const fetchImpl = async (url) => {
  const u = new URL(url); const id = u.pathname.split('/')[3]; const sheet = u.searchParams.get('sheet');
  if (id === 'PRIVATEPRIVATEPRIVATEPRIV') return { ok: true, status: 200, text: async () => '<html>login</html>' };
  const body = files[id]?.[sheet]; if (!body) return { ok: false, status: 404, text: async () => '' };
  return { ok: true, status: 200, text: async () => body };
};
const src = (id, nama) => ({ id: nama, nama, url: `https://docs.google.com/spreadsheets/d/${id}/edit`, aktif: true, simulasi: true });

const r1 = await syncAll(XLSX, [src('AAAAAAAAAAAAAAAAAAAAAAAA', 'A')], { fetchImpl });
ok('Satu spreadsheet sukses', r1.ok);
const m1 = buildModel({ meta: {}, ...r1.data }, defaultFilters, {}).m;
ok('Hasil sama dengan Excel (omzet)', m1.omzet === 49369500, String(m1.omzet));
ok('Hasil sama dengan Excel (laba bersih)', Math.abs(m1.labaBersih - 30807945) < 1, String(m1.labaBersih));

const r2 = await syncAll(XLSX, [src('AAAAAAAAAAAAAAAAAAAAAAAA', 'A'), src('BBBBBBBBBBBBBBBBBBBBBBBB', 'B')], { fetchImpl });
const mm = buildModel({ meta: {}, ...r2.data }, defaultFilters, {});
ok('Dua spreadsheet -> 2 unit', r2.ok && mm.kodes.length === 2, mm.kodes.join(','));
ok('Konsolidasi = jumlah unit', Math.abs(mm.m.omzet - mm.perUnit.reduce((s, u) => s + u.m.omzet, 0)) < 1, `${mm.m.omzet}`);
ok('Unit kedua lebih kecil', mm.perUnit[1].m.omzet < mm.perUnit[0].m.omzet);

const r3 = await syncAll(XLSX, [src('AAAAAAAAAAAAAAAAAAAAAAAA', 'A'), src('PRIVATEPRIVATEPRIVATEPRIV', 'Privat')], { fetchImpl });
ok('Satu sumber gagal -> semua dibatalkan, data lama aman', !r3.ok && r3.data === null && r3.reports[1].error.includes('publik'), r3.reports[1].error);
const r4 = await syncAll(XLSX, [src('CCCCCCCCCCCCCCCCCCCCCCCC', 'Tidak ada')], { fetchImpl });
ok('Spreadsheet tidak ditemukan -> galat jelas', !r4.ok && /wajib/.test(r4.reports[0].error));
console.log(fail ? `\n${fail} UJI GAGAL` : '\nSEMUA UJI KONEKSI LULUS'); process.exit(fail ? 1 : 0);
