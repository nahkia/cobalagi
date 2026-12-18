// Membuat workbook ekspor dengan tata letak yang sama dengan template Excel awal, sehingga hasil ekspor dapat diimpor kembali.
import { TABLES } from '../data/schemas.js';
import { MONTHS, buildModel, defaultFilters, finalize, unitRaw } from './calc.js';

export function templateSheets(db) {
  const nama = (k) => db.units.find((u) => u.kode === k)?.nama || k;
  const out = [];
  const tbl = (key, extra = (r) => r) => {
    const def = TABLES[key];
    const fields = def.fields.filter((f) => !(f.optional && key !== 'penjualan'));
    out.push({
      name: def.sheet, header: fields.map((f) => f.h),
      rows: db[key].map((r0) => { const r = extra(r0); return fields.map((f) => (f.t === 'unit' ? nama(r.unit) : f.k === 'antarunit' ? (r.antarunit ? 'Ya' : 'Tidak') : r[f.k] ?? '')); }),
    });
  };
  tbl('units'); tbl('penjualan'); tbl('pembelian'); tbl('produksi'); tbl('bop'); tbl('kas');

  // 07 rekap mingguan (turunan, hanya untuk dibaca)
  const wk = buildModel(db, defaultFilters, {}).series.mingguan;
  out.push({ name: '07_Rekap_Mingguan', header: ['Periode', 'Penjualan Bersih (Rp)', 'Jumlah Produksi (pcs)', 'Bahan Baku Terpakai (Rp)', 'Total Biaya Produksi (Rp)'], rows: wk.map((b) => [b.label, Math.round(b.bersih), b.produksi, Math.round(b.bahan), Math.round(b.bop + b.tkl)]) });

  // 08 laba rugi bulanan (vertikal)
  const lr = [];
  db.lainnya.forEach((l) => {
    const raw = unitRaw(db, l.unit, (iso) => iso.slice(0, 7) === l.periode, {}); const m = finalize(raw);
    const U = nama(l.unit);
    const push = (p, v, c) => lr.push([p, v, c ?? '', U, l.periode]);
    push('Penjualan Bruto', raw.omzet); push('Retur Penjualan', -raw.retur); push('Diskon Penjualan', -raw.diskon); push('Penjualan Bersih', raw.bersih);
    push('Bahan Baku Terpakai', raw.bahan); push('Biaya Produksi Harian', raw.tkl + raw.bop, 'Termasuk tenaga kerja langsung'); push('Estimasi HPP Penjualan', Math.round(raw.hppPenjualan ?? 0));
    push('Laba Kotor', Math.round(m.labaKotor ?? 0)); push('Beban Operasional', l.bebanOperasional); push('Pendapatan Lain-lain', l.pendapatanLain);
    if (l.bebanLain != null) push('Beban Lain-lain', l.bebanLain); if (l.bebanPajak != null) push('Beban Pajak', l.bebanPajak);
    push('Laba Bersih Sebelum Pajak', Math.round(m.labaSebelumPajak ?? 0));
  });
  out.push({ name: TABLES.lainnya.sheet, header: ['Pos Laporan', 'Nilai (Rp)', 'Catatan', 'Unit Usaha', 'Periode'], rows: lr });

  // 09 neraca (vertikal)
  const nr = [];
  db.neraca.forEach((n) => {
    const U = nama(n.unit); const push = (p, v) => nr.push([p, v, '', U, n.tanggal]);
    push('Kas dan Setara Kas', n.kas); push('Piutang Usaha', n.piutang); push('Persediaan', n.persediaan); push('Aset Tetap Bersih', n.asetTetap);
    push('TOTAL ASET', n.kas + n.piutang + n.persediaan + n.asetTetap); push('Utang Usaha', n.utangUsaha); push('Pinjaman', n.pinjaman); push('TOTAL KEWAJIBAN', n.utangUsaha + n.pinjaman);
    push('Ekuitas Lainnya', n.ekuitasLain); push('Laba Bersih Periode Berjalan', n.labaBerjalan); push('TOTAL EKUITAS', n.ekuitasLain + n.labaBerjalan);
  });
  out.push({ name: TABLES.neraca.sheet, header: ['Pos Neraca', 'Nilai (Rp)', 'Catatan', 'Unit Usaha', 'Periode'], rows: nr });

  out.push({ name: TABLES.target.sheet, header: TABLES.target.fields.map((f) => f.h), rows: db.target.map((t) => [nama(t.unit), `${MONTHS[+t.periode.slice(5, 7) - 1]} ${t.periode.slice(0, 4)}`, t.omzet, t.laba, t.hppPct, t.bopPct]) });
  return out;
}
