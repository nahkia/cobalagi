import React from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useApp } from '../store.jsx';
import { buildModel, selectNeraca } from '../lib/calc.js';
import { rp, tgl } from '../lib/format.js';
import { NA, Notice, PageHeader, Section, SimTag } from '../components/ui.jsx';
import { exportPdf, exportXlsx, safeRun } from '../lib/exportUtils.js';

export default function Neraca() {
  const { db, model, notify } = useApp();
  const n = selectNeraca(db, model.kodes, model.range?.to);
  if (!n) return <div className="space-y-4"><PageHeader title="Laporan Neraca" /><Notice kind="warn" title="DATA BELUM TERSEDIA">Tidak ada data neraca untuk unit/periode terpilih.</Notice></div>;

  // Baris: [label, nilai|undefined(NA), jenis]
  const R = [
    ['ASET LANCAR', null, 'h'],
    ['Kas dan Setara Kas', n.kas], ['Piutang Usaha', n.piutang],
    ['Persediaan Bahan Baku', undefined], ['Persediaan Barang Dalam Proses', undefined], ['Persediaan Barang Jadi', undefined],
    ['Persediaan (total, belum dirinci per jenis)', n.persediaan, 'i'],
    ['Total Aset Lancar', n.kas + n.piutang + n.persediaan, 't'],
    ['ASET TETAP', null, 'h'],
    ['Tanah dan Bangunan', undefined], ['Mesin Produksi', undefined], ['Kendaraan', undefined], ['Peralatan', undefined], ['Akumulasi Penyusutan', undefined],
    ['Aset Tetap Bersih (belum dirinci)', n.asetTetap, 'i'],
    ['Total Aset Tetap', n.asetTetap, 't'],
    ['TOTAL ASET', n.totalAset, 'g'],
    ['KEWAJIBAN', null, 'h'],
    ['Utang Usaha', n.utangUsaha], ['Utang Jangka Pendek', undefined], ['Utang Jangka Panjang', undefined],
    ['Pinjaman (belum dirinci jangka pendek/panjang)', n.pinjaman, 'i'],
    ['Total Kewajiban', n.totalKewajiban, 't'],
    ['EKUITAS', null, 'h'],
    ['Modal', undefined], ['Laba Ditahan', undefined],
    ['Ekuitas Lainnya (angka penyeimbang ilustratif)', n.ekuitasLain, 'i'],
    ['Laba Tahun Berjalan', n.labaBerjalan],
    ['Total Ekuitas', n.totalEkuitas, 't'],
    ['TOTAL KEWAJIBAN + EKUITAS', n.totalKewajiban + n.totalEkuitas, 'g'],
  ];
  const header = ['Pos Neraca', 'Nilai (Rp)'];
  const body = () => R.map(([l, v]) => [l, v === null ? '' : v === undefined ? 'DATA BELUM TERSEDIA' : rp(v)]);
  const sub = `Posisi per ${tgl(n.tanggal)} · ${n.jumlahUnit} unit`;

  // Pemeriksaan silang dengan laba rugi & kas
  const lr = buildModel(db, { ...model.filters, tahun: n.tanggal.slice(0, 4), bulan: 'all', minggu: 'all', from: '', to: n.tanggal }, {}, null).m.labaBersih;

  return (
    <div className="space-y-4">
      <PageHeader title="Laporan Neraca" subtitle={`${sub} — neraca adalah posisi pada satu tanggal, bukan akumulasi periode filter`}>
        <button className="btn" onClick={() => safeRun(() => exportXlsx([{ name: 'Neraca', header, rows: body() }], 'laporan-neraca'), notify)}><FileSpreadsheet className="h-4 w-4" />Excel</button>
        <button className="btn" onClick={() => safeRun(() => exportPdf({ title: 'Laporan Neraca', subtitle: sub, columns: header, rows: body(), filename: 'laporan-neraca' }), notify)}><FileText className="h-4 w-4" />PDF</button>
      </PageHeader>

      {n.seimbang
        ? <Notice kind="ok" title="NERACA SEIMBANG">Total Aset {rp(n.totalAset)} = Total Kewajiban + Ekuitas {rp(n.totalKewajiban + n.totalEkuitas)} (selisih Rp 0).</Notice>
        : <Notice kind="err" title="NERACA TIDAK SEIMBANG">Total Aset {rp(n.totalAset)} ≠ Kewajiban + Ekuitas {rp(n.totalKewajiban + n.totalEkuitas)}. Selisih {rp(n.selisih)}. Periksa data neraca.</Notice>}

      <Section title="Neraca" subtitle={sub}>
        <div className="overflow-x-auto rounded-lg border border-navy-100">
          <table className="min-w-full"><tbody>
            {R.map(([l, v, k], i) => (
              <tr key={i} className={k === 'h' ? 'bg-navy-900 text-white' : k === 'g' ? 'bg-leaf-50 font-bold' : k === 't' ? 'bg-navy-50 font-semibold' : ''}>
                <td className={`td ${k === 'h' ? '!border-0 font-semibold tracking-wide !text-white' : k === 'i' ? 'pl-7 italic text-navy-600' : k ? '' : 'pl-7'}`}>{l}</td>
                <td className={`td text-right tabular-nums ${k === 'h' ? '!border-0' : ''}`}>{v === null ? '' : v === undefined ? <NA small /> : rp(v)}</td>
              </tr>))}
          </tbody></table>
        </div>
        <div className="mt-2"><SimTag /></div>
      </Section>

      <Section title="Pemeriksaan Akuntansi">
        <ul className="space-y-1.5 text-sm">
          <li className="flex items-start gap-2"><b className={n.seimbang ? 'text-leaf-700' : 'text-red-600'}>{n.seimbang ? '✓' : '✗'}</b> Persamaan akuntansi: Aset = Kewajiban + Ekuitas</li>
          <li className="flex items-start gap-2"><b className={lr != null && Math.abs(lr - n.labaBerjalan) <= 1 ? 'text-leaf-700' : 'text-red-600'}>{lr != null && Math.abs(lr - n.labaBerjalan) <= 1 ? '✓' : '✗'}</b> Laba tahun berjalan di neraca ({rp(n.labaBerjalan)}) {lr != null && Math.abs(lr - n.labaBerjalan) <= 1 ? 'sama dengan' : 'berbeda dari'} laba bersih Laporan Laba Rugi s/d {tgl(n.tanggal)} ({rp(lr) ?? 'tidak tersedia'})</li>
          <li className="flex items-start gap-2"><b className="text-amber-600">!</b> Ekuitas Lainnya adalah angka penyeimbang dari file sumber; rincian modal dan laba ditahan belum tersedia sehingga baris-barisnya ditandai DATA BELUM TERSEDIA.</li>
        </ul>
      </Section>
    </div>
  );
}
