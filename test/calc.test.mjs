// Uji perhitungan terhadap angka referensi di file sumber (sheet 08 & 09). Jalankan: npm test
import fs from 'node:fs';
import { buildModel, defaultFilters, runChecks, selectNeraca, kasSeries } from '../src/lib/calc.js';

const db = JSON.parse(fs.readFileSync(new URL('../src/data/dataset.json', import.meta.url)));
let fail = 0;
const eq = (nama, a, b, tol = 1) => { const ok = (a == null && b == null) || (a != null && b != null && Math.abs(a - b) <= tol); if (!ok) fail++; console.log(ok ? 'OK  ' : 'GAGAL', nama, '| hitung:', a, '| harapan:', b); };

const full = buildModel(db, defaultFilters, {});
const m = full.m;
eq('Omzet (bruto)', m.omzet, 49369500);
eq('Retur', m.retur, 123000); eq('Diskon', m.diskon, 27894);
eq('Penjualan bersih', m.bersih, 49218606);
eq('Bahan terpakai', m.bahan, 2582053);
eq('Biaya produksi (bahan+TKL+BOP)', m.biayaProduksi, 2582053 + 13360000);
eq('BOP (tanpa TKL)', m.bop, 5740000); eq('TKL', m.tkl, 7620000);
eq('HPP penjualan', m.hppPenjualan, 15310661);
eq('Laba kotor', m.labaKotor, 33907945);
eq('Laba operasional', m.labaOperasional, 33907945 - 3250000);
eq('Laba sebelum pajak', m.labaSebelumPajak, 30807945);
eq('Laba bersih (pajak belum tersedia)', m.labaBersih, 30807945);
eq('Pencapaian omzet', m.pencapaianOmzet, 49369500 / 51679536, 1e-9);
eq('Pertumbuhan omzet (tidak ada periode pembanding)', full.growth.omzet, null);
// mingguan harus cocok dengan sheet 07
const wk = full.series.mingguan.map((b) => Math.round(b.bersih));
const ref = [10941632, 11177181, 11117042, 11010026, 4972725];
ref.forEach((v, i) => eq(`Minggu ${i + 1} penjualan bersih`, wk[i], v));
eq('Jumlah produksi minggu 1', full.series.mingguan[0].produksi, 2953);
// seluruh seri harus menjumlah ke total (konsistensi filter)
eq('Sum harian = total omzet', full.series.harian.reduce((s, b) => s + b.omzet, 0), m.omzet);
eq('Sum HPP harian = HPP penjualan', full.series.harian.reduce((s, b) => s + b.hpp, 0), m.hppPenjualan);
// filter minggu 2: beban operasional tidak tersedia kecuali alokasi proporsional diaktifkan
const w2 = buildModel(db, { ...defaultFilters, minggu: '2' }, {});
eq('Minggu 2 omzet', w2.m.bersih, 11177181);
eq('Minggu 2 laba operasional = DATA BELUM TERSEDIA', w2.m.labaOperasional, null);
eq('Minggu 2 pertumbuhan omzet vs periode sebelumnya ada', w2.growth.omzet != null ? 1 : 0, 1);
const w2p = buildModel(db, { ...defaultFilters, minggu: '2' }, { prorate: true });
eq('Minggu 2 beban operasional proporsional (7/31)', w2p.m.opex, 3250000 * 7 / 31, 0.01);
// neraca
const n = selectNeraca(db, full.kodes, null);
eq('Total aset', n.totalAset, 155318553); eq('Selisih neraca', n.selisih, 0);
eq('Saldo awal kas tersirat', kasSeries(db, full.kodes, () => true).opening, 14750000);
// rentang tanggal kosong
const none = buildModel(db, { ...defaultFilters, from: '2027-01-01' }, {});
eq('Tanpa data -> omzet 0', none.m.omzet, 0);
const checks = runChecks(db);
const gagal = checks.filter((c) => c.level === 'gagal');
console.log('\nValidasi data:', checks.length, 'pemeriksaan,', gagal.length, 'gagal,', checks.filter((c) => c.level === 'peringatan').length, 'peringatan');
gagal.forEach((c) => { console.log('  GAGAL:', c.nama, c.detail); fail++; });
console.log(fail ? `\n${fail} UJI GAGAL` : '\nSEMUA UJI LULUS'); process.exit(fail ? 1 : 0);
