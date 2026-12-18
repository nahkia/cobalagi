import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { selectNeraca } from '../lib/calc.js';
import { axisRp, pct, rp } from '../lib/format.js';
import { COLORS, Delta, NA, Notice, PageHeader, Section, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';
import { statement } from './LabaRugi.jsx';

const rank = (arr, f, asc = false) => { const s = [...arr].filter((x) => f(x) != null).sort((a, b) => (asc ? f(a) - f(b) : f(b) - f(a))); return Object.fromEntries(s.map((x, i) => [x.unit.kode, i + 1])); };

export default function Unit() {
  const { db, model, setFilters, filters } = useApp();
  const { perUnit, m, kodes } = model;
  const [sel, setSel] = useState(null);
  const withBS = perUnit.map((u) => { const nr = selectNeraca(db, [u.unit.kode], model.range?.to); return { ...u, aset: nr?.totalAset ?? null, piutang: nr?.piutang ?? null, nr }; });
  const pk = withBS.some((u) => u.m.labaBersih != null) ? 'labaBersih' : 'labaKotor';
  const rOmz = rank(withBS, (u) => u.m.omzet); const rPro = rank(withBS, (u) => u.m[pk]);
  const rHpp = rank(withBS, (u) => u.m.hppPct, true); const rBop = rank(withBS, (u) => u.m.bopPct, true);
  const rugi = withBS.filter((u) => u.m[pk] != null && u.m[pk] < 0);

  const growth = withBS.map((u) => {
    const wk = []; // pertumbuhan: rata-rata omzet/hari minggu terakhir vs sebelumnya
    const byWeek = new Map();
    model.rows.penjualan.filter((r) => r.unit === u.unit.kode).forEach((r) => { const k = `${r.tanggal.slice(0, 7)}-W${Math.min(5, Math.ceil(+r.tanggal.slice(8) / 7))}`; const o = byWeek.get(k) || { v: 0, d: new Set() }; o.v += r.bruto; o.d.add(r.tanggal); byWeek.set(k, o); });
    const ks = [...byWeek.keys()].sort(); const a = byWeek.get(ks[ks.length - 1]); const b = byWeek.get(ks[ks.length - 2]);
    return { kode: u.unit.kode, g: a && b ? (a.v / a.d.size) / (b.v / b.d.size) - 1 : null, from: ks[ks.length - 2], to: ks[ks.length - 1] };
  });

  const cols = [
    { key: 'nama', label: 'Nama Unit Usaha', value: (r) => r.unit.nama }, { key: 'wil', label: 'Wilayah', value: (r) => r.unit.wilayah },
    { key: 'omzet', label: 'Omzet', align: 'right', value: (r) => r.m.omzet, fmt: rp }, { key: 'hpp', label: 'HPP', align: 'right', value: (r) => r.m.hppPenjualan, render: (r) => rp(r.m.hppPenjualan) ?? <NA small /> },
    { key: 'bop', label: 'BOP', align: 'right', value: (r) => r.m.bop, fmt: rp }, { key: 'lk', label: 'Laba Kotor', align: 'right', value: (r) => r.m.labaKotor, fmt: rp },
    { key: 'lb', label: 'Laba Bersih', align: 'right', value: (r) => r.m.labaBersih, render: (r) => rp(r.m.labaBersih) ?? <NA small /> },
    { key: 'npm', label: 'Net Profit Margin', align: 'right', value: (r) => r.m.npm, render: (r) => pct(r.m.npm) ?? <NA small /> },
    { key: 'aset', label: 'Total Aset', align: 'right', value: (r) => r.aset, render: (r) => rp(r.aset) ?? <NA small /> }, { key: 'pt', label: 'Total Piutang', align: 'right', value: (r) => r.piutang, render: (r) => rp(r.piutang) ?? <NA small /> },
  ];
  const rk = [
    { key: 'nama', label: 'Unit Usaha', value: (r) => r.unit.nama }, { key: 'a', label: 'Rank Omzet', align: 'right', value: (r) => rOmz[r.unit.kode] ?? '-' }, { key: 'b', label: `Rank Profit (${pk === 'labaBersih' ? 'laba bersih' : 'laba kotor'})`, align: 'right', value: (r) => rPro[r.unit.kode] ?? '-' },
    { key: 'c', label: 'Rank Efisiensi HPP', align: 'right', value: (r) => rHpp[r.unit.kode] ?? '-' }, { key: 'd', label: 'Rank Efisiensi BOP', align: 'right', value: (r) => rBop[r.unit.kode] ?? '-' },
    { key: 'e', label: 'HPP / omzet', align: 'right', value: (r) => r.m.hppPct, fmt: (v) => pct(v) }, { key: 'f', label: 'BOP / omzet', align: 'right', value: (r) => r.m.bopPct, fmt: (v) => pct(v) },
    { key: 'g', label: 'Pertumbuhan omzet (minggu terakhir vs sebelumnya, per hari)', align: 'right', value: (r) => growth.find((x) => x.kode === r.unit.kode)?.g, render: (r) => { const g = growth.find((x) => x.kode === r.unit.kode)?.g; return g == null ? <NA small /> : <Delta v={g} />; }, fmt: (v) => (v == null ? 'n/a' : pct(v)) },
  ];
  const detail = withBS.find((u) => u.unit.kode === sel);
  const chart = withBS.map((u) => ({ nama: u.unit.nama, Omzet: u.m.omzet, HPP: u.m.hppPenjualan ?? 0, BOP: u.m.bop, 'Laba kotor': u.m.labaKotor ?? 0 }));

  return (
    <div className="space-y-4">
      <PageHeader title="Analisis Unit Usaha" subtitle="Dashboard konsolidasi untuk membandingkan seluruh unit. Klik baris untuk membuka detail laporan keuangan unit" />
      {m && perUnit.length === 1 && <Notice kind="info">Dataset saat ini baru memuat 1 unit usaha, sehingga peringkat hanya berisi satu unit. Tambah/impor data unit lain (menu Data dan Pengaturan) dan seluruh peringkat serta konsolidasi akan terisi otomatis. Transaksi antarunit yang ditandai “Antarunit” dieliminasi dari konsolidasi.</Notice>}
      {rugi.length > 0 && <Notice kind="err" title="Unit yang mengalami kerugian">{rugi.map((u) => `${u.unit.nama} (${rp(u.m[pk])})`).join(', ')}</Notice>}
      <Section><DataTable title="Perbandingan Unit Usaha" columns={cols} rows={withBS} rowKey={(r) => r.unit.kode} selectedKey={sel} onRowClick={(r) => setSel(r.unit.kode)} exportName="analisis-unit" footer={perUnit.length > 1 ? { nama: 'Konsolidasi', omzet: rp(m.omzet), hpp: rp(m.hppPenjualan), bop: rp(m.bop), lk: rp(m.labaKotor), lb: rp(m.labaBersih) ?? 'DATA BELUM TERSEDIA', npm: pct(m.npm) ?? '', aset: '', pt: '' } : undefined} /></Section>
      <Section><DataTable title="Peringkat dan Efisiensi" subtitle="Peringkat 1 = terbaik. Efisiensi: rasio biaya terhadap omzet makin rendah makin baik" columns={rk} rows={withBS} rowKey={(r) => r.unit.kode} exportName="peringkat-unit" searchable={false} /></Section>
      <Section title="Grafik Perbandingan"><ChartBox h={Math.max(240, chart.length * 60)} empty={!chart.length}><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="nama" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="Omzet" fill={COLORS.navy} radius={[3, 3, 0, 0]} /><Bar dataKey="HPP" fill={COLORS.navy3} radius={[3, 3, 0, 0]} /><Bar dataKey="BOP" fill={COLORS.amber} radius={[3, 3, 0, 0]} /><Bar dataKey="Laba kotor" fill={COLORS.green} radius={[3, 3, 0, 0]} /></BarChart></ChartBox></Section>

      {detail ? (
        <Section title={`Detail Keuangan: ${detail.unit.nama}`} subtitle={`${detail.unit.kode} · ${detail.unit.wilayah || '-'} · ${detail.unit.klaster || '-'} · Manager: ${detail.unit.manager || '-'}`} actions={<><button className="btn" onClick={() => setFilters({ ...filters, unit: detail.unit.kode })}>Jadikan filter unit</button><button className="btn" onClick={() => setSel(null)}>Tutup</button></>}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div><h4 className="mb-1 text-sm font-semibold">Ringkasan Laba Rugi</h4><table className="min-w-full"><tbody>{statement(detail.m).map((r) => <tr key={r.l} className={r.k ? 'bg-navy-50 font-semibold' : ''}><td className="td">{r.l}</td><td className="td text-right tabular-nums">{r.v == null ? <NA small /> : rp(r.v)}</td></tr>)}</tbody></table></div>
            <div><h4 className="mb-1 text-sm font-semibold">Ringkasan Neraca {detail.nr ? `(${detail.nr.tanggal})` : ''}</h4>{detail.nr ? <table className="min-w-full"><tbody>{[['Kas dan setara kas', detail.nr.kas], ['Piutang usaha', detail.nr.piutang], ['Persediaan', detail.nr.persediaan], ['Aset tetap bersih', detail.nr.asetTetap], ['Total aset', detail.nr.totalAset], ['Total kewajiban', detail.nr.totalKewajiban], ['Total ekuitas', detail.nr.totalEkuitas]].map(([l, v]) => <tr key={l} className={l.startsWith('Total') ? 'bg-navy-50 font-semibold' : ''}><td className="td">{l}</td><td className="td text-right tabular-nums">{rp(v)}</td></tr>)}<tr><td className="td">Status neraca</td><td className={`td text-right font-semibold ${detail.nr.seimbang ? 'text-leaf-700' : 'text-red-600'}`}>{detail.nr.seimbang ? 'Seimbang' : `Tidak seimbang (${rp(detail.nr.selisih)})`}</td></tr></tbody></table> : <NA />}</div>
          </div>
        </Section>
      ) : <p className="text-center text-xs text-navy-400">Pilih satu baris pada tabel untuk membuka detail laporan keuangan unit.</p>}
    </div>
  );
}
