import React, { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { selectNeraca, targetPct } from '../lib/calc.js';
import { axisRp, pct, rp, tgl } from '../lib/format.js';
import { COLORS, Delta, Notice, PageHeader, Progress, Section, StatCard, Tabs, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, GRANS, useGran } from '../components/charts.jsx';

export default function Dashboard() {
  const { model, db, settings } = useApp();
  const { m, series, perUnit, growth, prior } = model;
  const [gTrend, setGTrend] = useState('harian');
  const [g, , gTabs] = useGran('mingguan');
  const ner = selectNeraca(db, model.kodes, model.range?.to);
  const tHpp = targetPct(db, model, 'hppPct'); const tBop = targetPct(db, model, 'bopPct');
  const S = series[g]; const T = series[gTrend];
  const unitData = perUnit.map((u) => ({ nama: u.unit.nama, Omzet: u.m.omzet, 'Laba Kotor': u.m.labaKotor ?? 0, 'Laba Bersih': u.m.labaBersih ?? 0 }));
  const partial = m.opex == null;

  return (
    <div className="space-y-4">
      <PageHeader title="Dashboard Utama" subtitle="Ringkasan kinerja keuangan seluruh unit sesuai filter di atas" />
      {partial && <Notice kind="warn" title="Laba operasional & laba bersih: DATA BELUM TERSEDIA untuk periode ini">Beban operasional dan pendapatan lain-lain pada sumber data hanya tersedia per bulan, sehingga tidak dapat dihitung untuk rentang sebagian bulan. Pilih bulan penuh, atau aktifkan alokasi proporsional (estimasi) di Data dan Pengaturan › Pengaturan.</Notice>}
      {settings.prorate && m.opexStatus === 'proporsional' && <Notice kind="info">Beban operasional dialokasikan proporsional per hari (estimasi), sesuai pengaturan.</Notice>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard title="Total Omzet" value={m.omzet} icon="TrendingUp" tone="green" hint={rp(m.omzet)} sub="Penjualan bruto (tunai + kredit)" />
        <StatCard title="Total Penjualan Bersih" value={m.bersih} icon="Receipt" hint={rp(m.bersih)} sub="Omzet − retur − diskon" />
        <StatCard title="Total HPP" value={m.hppPenjualan} icon="Factory" hint={rp(m.hppPenjualan)} sub={`HPP penjualan · biaya produksi ${rp(m.biayaProduksi)}`} />
        <StatCard title="Total BOP" value={m.bop} icon="Zap" tone="amber" hint={rp(m.bop)} sub="Sudah termasuk dalam HPP (tidak dihitung ganda)" />
        <StatCard title="Laba Kotor" value={m.labaKotor} icon="Coins" tone="green" hint={rp(m.labaKotor)} sub={`GPM ${pct(m.gpm) ?? 'n/a'}`} />
        <StatCard title="Laba Bersih" value={m.labaBersih} icon="PiggyBank" tone="green" hint={rp(m.labaBersih)} sub="Sebelum pajak (pajak belum tersedia)" />
        <StatCard title="Total Aset" value={ner?.totalAset ?? null} icon="Building" hint={rp(ner?.totalAset)} sub={ner ? `Posisi neraca ${tgl(ner.tanggal)}` : 'Neraca belum tersedia'} />
        <StatCard title="Total Kewajiban" value={ner?.totalKewajiban ?? null} icon="Landmark" tone="red" hint={rp(ner?.totalKewajiban)} sub={ner ? (ner.seimbang ? 'Neraca seimbang ✓' : 'NERACA TIDAK SEIMBANG') : ''} />
      </div>

      <Section title="Indikator Kinerja" subtitle="Rasio dihitung dari data terfilter; target dari sheet Target">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-lg bg-navy-50 p-3"><div className="text-xs text-navy-500">Pertumbuhan omzet {prior ? `vs ${tgl(prior.from)}–${tgl(prior.to)}` : ''}</div><div className="mt-1 text-xl font-bold">{growth.omzet == null ? <span className="text-sm font-semibold text-amber-700">DATA BELUM TERSEDIA (tidak ada periode pembanding)</span> : <Delta v={growth.omzet} />}</div></div>
          <Progress label="HPP terhadap omzet" value={m.hppPct} target={tHpp ?? 1} right={`${pct(m.hppPct) ?? '-'}${tHpp != null ? ` · target ≤ ${pct(tHpp, 0)}` : ''}`} tone={tHpp != null && m.hppPct != null ? (m.hppPct <= tHpp ? 'bg-leaf-500' : 'bg-red-500') : 'bg-navy-400'} />
          <Progress label="BOP terhadap omzet" value={m.bopPct} target={tBop ?? 1} right={`${pct(m.bopPct) ?? '-'}${tBop != null ? ` · target ≤ ${pct(tBop, 0)}` : ''}`} tone={tBop != null && m.bopPct != null ? (m.bopPct <= tBop ? 'bg-leaf-500' : 'bg-red-500') : 'bg-navy-400'} />
          <Progress label="Net Profit Margin" value={m.npm} target={0.5} tone="bg-leaf-500" right={pct(m.npm) ?? 'DATA BELUM TERSEDIA'} />
          <Progress label="Pencapaian target omzet" value={m.pencapaianOmzet} right={m.pencapaianOmzet == null ? 'DATA BELUM TERSEDIA' : `${pct(m.pencapaianOmzet)} dari ${rp(m.targetOmzet)}`} />
          <Progress label="Pencapaian target laba bersih" value={m.pencapaianLaba} right={m.pencapaianLaba == null ? 'DATA BELUM TERSEDIA' : `${pct(m.pencapaianLaba)} dari ${rp(m.targetLaba)}`} />
        </div>
      </Section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Tren Omzet" actions={<Tabs size="sm" tabs={GRANS} value={gTrend} onChange={setGTrend} />}>
          <ChartBox empty={!T.length}><AreaChart data={T}><defs><linearGradient id="gO" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={COLORS.green} stopOpacity={0.35} /><stop offset="95%" stopColor={COLORS.green} stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Area type="monotone" dataKey="omzet" name="Omzet" stroke={COLORS.green} strokeWidth={2} fill="url(#gO)" /></AreaChart></ChartBox>
        </Section>
        <Section title="Perbandingan Omzet dan HPP" actions={gTabs}>
          <ChartBox empty={!S.length}><BarChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="omzet" name="Omzet" fill={COLORS.navy} radius={[3, 3, 0, 0]} /><Bar dataKey="hpp" name="HPP penjualan" fill={COLORS.green} radius={[3, 3, 0, 0]} /></BarChart></ChartBox>
        </Section>
        <Section title="Perbandingan Omzet dan Profit" subtitle="Profit pada grafik = laba kotor (beban operasional hanya tersedia bulanan)" actions={gTabs}>
          <ChartBox empty={!S.length}><ComposedChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="omzet" name="Omzet" fill={COLORS.navy3} radius={[3, 3, 0, 0]} /><Line type="monotone" dataKey="labaKotor" name="Laba kotor" stroke={COLORS.green} strokeWidth={2.5} dot={g !== 'harian'} /></ComposedChart></ChartBox>
        </Section>
        <Section title="Pertumbuhan Profit" subtitle="Laba kotor dan pertumbuhan rata-rata per hari terhadap periode sebelumnya" actions={gTabs}>
          <ChartBox empty={!S.length}><ComposedChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} width={40} /><Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n.includes('%') ? pct(v) : rp(v))} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar yAxisId="l" dataKey="labaKotor" name="Laba kotor" fill={COLORS.green} radius={[3, 3, 0, 0]} /><Line yAxisId="r" type="monotone" dataKey="growthLaba" name="Pertumbuhan (%)" stroke={COLORS.navy} strokeWidth={2} dot={g !== 'harian'} connectNulls /></ComposedChart></ChartBox>
        </Section>
      </div>

      <Section title="Perbandingan Kinerja Unit Usaha">
        <ChartBox h={Math.max(220, unitData.length * 60)} empty={!unitData.length}><BarChart data={unitData} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis type="number" {...axisProps} tickFormatter={axisRp} /><YAxis type="category" dataKey="nama" {...axisProps} width={110} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="Omzet" fill={COLORS.navy} radius={[0, 3, 3, 0]} /><Bar dataKey="Laba Kotor" fill={COLORS.green} radius={[0, 3, 3, 0]} />{!partial && <Bar dataKey="Laba Bersih" fill={COLORS.teal} radius={[0, 3, 3, 0]} />}</BarChart></ChartBox>
        <p className="mt-2 text-xs text-navy-500">Saat ini dataset hanya memuat 1 unit usaha. Struktur sudah siap untuk banyak unit (impor data unit lain di Data dan Pengaturan).</p>
      </Section>
    </div>
  );
}
