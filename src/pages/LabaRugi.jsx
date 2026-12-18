import React from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useApp } from '../store.jsx';
import { pct, rp } from '../lib/format.js';
import { NA, Notice, PageHeader, Section } from '../components/ui.jsx';
import { exportPdf, exportXlsx, safeRun } from '../lib/exportUtils.js';

export function statement(m) {
  return [
    { l: 'Pendapatan Penjualan (Omzet)', v: m.omzet, k: 'sub' },
    { l: 'Retur Penjualan', v: m.retur, s: '−' }, { l: 'Diskon Penjualan', v: m.diskon, s: '−' },
    { l: 'Penjualan Bersih', v: m.bersih, k: 'tot' },
    { l: 'Harga Pokok Penjualan', v: m.hppPenjualan, s: '−', note: 'estimasi: HPP/pcs × pcs terjual' },
    { l: 'Laba Kotor', v: m.labaKotor, k: 'tot' },
    { l: 'Beban Operasional', v: m.opex, s: '−', note: 'tersedia per bulan' },
    { l: 'Laba Operasional', v: m.labaOperasional, k: 'tot' },
    { l: 'Pendapatan Lain-lain', v: m.opex == null ? null : m.pendapatanLain ?? 0, s: '+' },
    { l: 'Beban Lain-lain', v: m.bebanLain, s: '−', na: m.opex != null && m.bebanLain == null, note: 'belum ada di sumber (dihitung 0)' },
    { l: 'Laba Sebelum Pajak', v: m.labaSebelumPajak, k: 'tot' },
    { l: 'Beban Pajak', v: m.bebanPajak, s: '−', na: m.opex != null && m.bebanPajak == null, note: 'belum ada di sumber (dihitung 0)' },
    { l: 'Laba Bersih', v: m.labaBersih, k: 'grand' },
  ];
}

export default function LabaRugi() {
  const { model, notify } = useApp();
  const { m, perUnit, range } = model;
  const multi = perUnit.length > 1;
  const cols = [{ id: 'k', name: multi ? 'Konsolidasi' : 'Total', m }, ...(multi ? perUnit.map((u) => ({ id: u.unit.kode, name: u.unit.nama, m: u.m })) : [])];
  const stm = cols.map((c) => statement(c.m));
  const lines = stm[0];
  const cell = (r, ci) => { const x = stm[ci][ri(r)]; return x; };
  const ri = (r) => lines.indexOf(r);
  const text = (x) => (x.v == null ? (x.na ? 'Belum tersedia' : 'DATA BELUM TERSEDIA') : x.na ? 'Belum tersedia' : `${x.s === '−' && x.v ? '(' : ''}${rp(x.v)}${x.s === '−' && x.v ? ')' : ''}`);
  const header = ['Pos', ...cols.map((c) => c.name), '% Penjualan Bersih'];
  const body = () => lines.map((r, i) => [r.l, ...cols.map((c, ci) => text(stm[ci][i])), m.bersih && r.v != null ? pct(r.v / m.bersih) : '']);
  const sub = `${range ? `${range.from} s/d ${range.to}` : 'tanpa data'} · ${model.kodes.length} unit`;

  return (
    <div className="space-y-4">
      <PageHeader title="Laporan Laba Rugi" subtitle="Format terstruktur; filter periode dan unit usaha mengikuti filter global di atas">
        <button className="btn" onClick={() => safeRun(() => exportXlsx([{ name: 'Laba Rugi', header, rows: body() }], 'laporan-laba-rugi'), notify)}><FileSpreadsheet className="h-4 w-4" />Excel</button>
        <button className="btn" onClick={() => safeRun(() => exportPdf({ title: 'Laporan Laba Rugi', subtitle: sub, columns: header, rows: body(), filename: 'laporan-laba-rugi' }), notify)}><FileText className="h-4 w-4" />PDF</button>
      </PageHeader>
      {m.opex == null && <Notice kind="warn" title="Sebagian pos DATA BELUM TERSEDIA">Beban operasional hanya tersedia per bulan. Pilih bulan penuh (atau kosongkan filter minggu/rentang), atau aktifkan alokasi proporsional di Data dan Pengaturan.</Notice>}
      <Section title="Laporan Laba Rugi" subtitle={sub}>
        <div className="overflow-x-auto rounded-lg border border-navy-100">
          <table className="min-w-full"><thead><tr><th className="th">Pos</th>{cols.map((c) => <th key={c.id} className="th text-right">{c.name}</th>)}<th className="th text-right">% Penj. Bersih</th></tr></thead>
            <tbody>{lines.map((r, i) => (
              <tr key={r.l} className={r.k === 'grand' ? 'bg-leaf-50 font-bold' : r.k === 'tot' ? 'bg-navy-50 font-semibold' : ''}>
                <td className={`td ${r.k ? '' : 'pl-7'}`}>{r.s && <span className="mr-1 text-navy-400">{r.s}</span>}{r.k === 'tot' || r.k === 'grand' ? '= ' : ''}{r.l}{r.note && <span className="ml-2 text-[11px] font-normal text-navy-400">{r.note}</span>}</td>
                {cols.map((c, ci) => { const x = stm[ci][i]; return <td key={c.id} className="td text-right tabular-nums">{x.v == null ? <NA small text={x.na ? 'BELUM TERSEDIA' : undefined} /> : x.na ? <NA small text="BELUM TERSEDIA" /> : `${x.s === '−' && x.v ? '(' : ''}${rp(x.v)}${x.s === '−' && x.v ? ')' : ''}`}</td>; })}
                <td className="td text-right text-navy-500">{m.bersih && r.v != null ? pct(r.v / m.bersih) : ''}</td>
              </tr>))}</tbody></table>
        </div>
        <div className="mt-3 space-y-1 text-xs text-navy-500">
          <p>Omzet berdasarkan transaksi penjualan (kredit tetap diakui). Beban pajak belum ada pada sumber data sehingga Laba Bersih = Laba Sebelum Pajak. BOP dan tenaga kerja langsung berada di dalam HPP, bukan di Beban Operasional (tidak dihitung ganda).</p>
          <p>Retur dan diskon: pembukuan sumber mengurangi penjualan; barang retur tidak dikoreksi pada HPP (mengikuti metode file sumber).</p>
        </div>
      </Section>
    </div>
  );
}
