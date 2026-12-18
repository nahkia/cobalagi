import React from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { targetPct } from '../lib/calc.js';
import { axisRp, pct, rp } from '../lib/format.js';
import { COLORS, NA, Notice, PageHeader, Progress, Section, StatCard, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, useGran } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';

export default function Profit() {
  const { model, db } = useApp();
  const { m, series, perUnit } = model;
  const [g, , gTabs] = useGran('mingguan');
  const S = series[g]; const B = series.bulanan;
  const key = m.labaBersih != null ? 'labaBersih' : 'labaKotor';
  const ranked = [...perUnit].filter((u) => u.m[key] != null).sort((a, b) => b.m[key] - a.m[key]);
  const best = ranked[0]; const worst = ranked[ranked.length - 1];
  const rugi = perUnit.filter((u) => u.m[key] != null && u.m[key] < 0);
  const tHpp = targetPct(db, model, 'hppPct'); const tBop = targetPct(db, model, 'bopPct');
  const unitChart = perUnit.map((u) => ({ nama: u.unit.nama, 'Laba kotor': u.m.labaKotor ?? 0, 'Laba operasional': u.m.labaOperasional ?? 0, 'Laba bersih': u.m.labaBersih ?? 0 }));

  return (
    <div className="space-y-4">
      <PageHeader title="Profitabilitas" subtitle="Laba kotor, operasional, dan bersih konsisten dengan Laporan Laba Rugi" />
      {m.opex == null && <Notice kind="warn" title="Laba operasional & bersih: DATA BELUM TERSEDIA untuk periode sebagian bulan">Beban operasional hanya ada per bulan. Peringkat di bawah memakai laba kotor. Pilih bulan penuh atau aktifkan alokasi proporsional di Data dan Pengaturan.</Notice>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard title="Laba Kotor" value={m.labaKotor} icon="Coins" tone="green" hint={rp(m.labaKotor)} sub={`Gross Profit Margin ${pct(m.gpm) ?? 'n/a'}`} />
        <StatCard title="Laba Operasional" value={m.labaOperasional} icon="Briefcase" tone="green" hint={rp(m.labaOperasional)} sub={`Operating Profit Margin ${pct(m.opm) ?? 'n/a'}`} />
        <StatCard title="Laba Bersih" value={m.labaBersih} icon="PiggyBank" tone="green" hint={rp(m.labaBersih)} sub={`Net Profit Margin ${pct(m.npm) ?? 'n/a'} · sebelum pajak`} />
        <StatCard title="Gross Profit Margin" value={m.gpm} f="pct" icon="Percent" sub="Laba kotor ÷ penjualan bersih" />
        <StatCard title="Operating Profit Margin" value={m.opm} f="pct" icon="Percent" sub="Laba operasional ÷ penjualan bersih" />
        <StatCard title="Net Profit Margin" value={m.npm} f="pct" icon="Percent" sub="Laba bersih ÷ penjualan bersih" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Section title="Unit dengan Profit Tertinggi"><div className="text-lg font-bold">{best ? best.unit.nama : <NA small />}</div><div className="text-sm text-navy-600">{best ? rp(best.m[key]) : ''} {best && <span className="text-xs">({key === 'labaBersih' ? 'laba bersih' : 'laba kotor'})</span>}</div></Section>
        <Section title="Unit dengan Profit Terendah"><div className="text-lg font-bold">{worst ? worst.unit.nama : <NA small />}</div><div className="text-sm text-navy-600">{worst ? rp(worst.m[key]) : ''}</div>{ranked.length === 1 && <p className="mt-1 text-xs text-navy-500">Hanya 1 unit pada filter ini.</p>}</Section>
        <Section title="Unit yang Mengalami Kerugian">{rugi.length ? rugi.map((u) => <div key={u.unit.kode} className="text-sm font-semibold text-red-600">{u.unit.nama}: {rp(u.m[key])}</div>) : <div className="text-sm font-semibold text-leaf-700">Tidak ada unit merugi ✓</div>}</Section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Perbandingan Profit Antarunit"><ChartBox h={Math.max(220, unitChart.length * 70)} empty={!unitChart.length}><BarChart data={unitChart}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="nama" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="Laba kotor" fill={COLORS.navy} radius={[3, 3, 0, 0]} /><Bar dataKey="Laba operasional" fill={COLORS.navy2} radius={[3, 3, 0, 0]} />{m.opex != null && <Bar dataKey="Laba bersih" fill={COLORS.green} radius={[3, 3, 0, 0]} />}</BarChart></ChartBox></Section>
        <Section title="Tren Profit Bulanan"><ChartBox empty={!B.length}><ComposedChart data={B}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="labaKotor" name="Laba kotor" fill={COLORS.navy3} radius={[3, 3, 0, 0]} /><Bar dataKey="labaBersih" name="Laba bersih" fill={COLORS.green} radius={[3, 3, 0, 0]} /></ComposedChart></ChartBox><p className="mt-2 text-xs text-navy-500">Baru satu bulan (Januari 2026) tersedia sehingga tren antar-bulan belum dapat dibaca.</p></Section>
      </div>

      <Section title="Tren Laba Kotor dan Margin" actions={gTabs}>
        <ChartBox empty={!S.length}><ComposedChart data={S.map((b) => ({ ...b, gpm: b.bersih ? b.labaKotor / b.bersih : null }))}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} width={40} domain={[0, 1]} /><Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n.includes('%') ? pct(v) : rp(v))} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar yAxisId="l" dataKey="labaKotor" name="Laba kotor" fill={COLORS.green} radius={[3, 3, 0, 0]} /><Line yAxisId="r" type="monotone" dataKey="gpm" name="Gross margin (%)" stroke={COLORS.navy} strokeWidth={2} dot={g !== 'harian'} /></ComposedChart></ChartBox>
      </Section>

      <Section title="Efisiensi Biaya terhadap Omzet" subtitle="Semakin rendah semakin efisien; garis target dari sheet Target">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Progress label="HPP / omzet" value={m.hppPct} target={tHpp ?? 1} right={`${pct(m.hppPct) ?? '-'}${tHpp != null ? ` (target ≤ ${pct(tHpp, 0)})` : ''}`} tone={tHpp != null && m.hppPct != null && m.hppPct > tHpp ? 'bg-red-500' : 'bg-leaf-500'} />
          <Progress label="BOP / omzet" value={m.bopPct} target={tBop ?? 1} right={`${pct(m.bopPct) ?? '-'}${tBop != null ? ` (target ≤ ${pct(tBop, 0)})` : ''}`} tone={tBop != null && m.bopPct != null && m.bopPct > tBop ? 'bg-red-500' : 'bg-leaf-500'} />
          <Progress label="Beban operasional / omzet" value={m.opexPct} right={pct(m.opexPct) ?? 'DATA BELUM TERSEDIA'} tone="bg-navy-400" />
          <Progress label="Tenaga kerja langsung / omzet" value={m.omzet ? m.tkl / m.omzet : null} right={pct(m.omzet ? m.tkl / m.omzet : null) ?? '-'} tone="bg-navy-400" />
        </div>
      </Section>

      <Section><DataTable title="Profit per Unit Usaha" exportName="profit-unit" rowKey={(r) => r.unit.kode} rows={perUnit} columns={[{ key: 'n', label: 'Unit', value: (r) => r.unit.nama }, { key: 'lk', label: 'Laba kotor', align: 'right', value: (r) => r.m.labaKotor, fmt: rp }, { key: 'lo', label: 'Laba operasional', align: 'right', value: (r) => r.m.labaOperasional, render: (r) => rp(r.m.labaOperasional) ?? <NA small /> }, { key: 'lb', label: 'Laba bersih', align: 'right', value: (r) => r.m.labaBersih, render: (r) => rp(r.m.labaBersih) ?? <NA small /> }, { key: 'npm', label: 'NPM', align: 'right', value: (r) => r.m.npm, render: (r) => pct(r.m.npm) ?? <NA small /> }]} /></Section>
    </div>
  );
}
