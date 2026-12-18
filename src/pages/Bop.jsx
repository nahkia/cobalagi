import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { groupRows, targetPct } from '../lib/calc.js';
import { axisRp, pct, rp } from '../lib/format.js';
import { COLORS, Delta, NA, Notice, PageHeader, SERIES, Section, StatCard, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, useGran } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';

const KOMP = [['gas', 'Gas dan LPG'], ['listrik', 'Listrik'], ['air', 'Air'], ['pemeliharaan', 'Pemeliharaan mesin'], ['penyusutan', 'Penyusutan peralatan']];

export default function Bop() {
  const { model, db } = useApp();
  const { m, series, rows, perUnit } = model;
  const [g, , gTabs] = useGran('mingguan');
  const S = series[g];
  const stacked = useMemo(() => groupRows(rows.bop, g, KOMP.map((k) => k[0])), [rows.bop, g]);
  const tBop = targetPct(db, model, 'bopPct');
  const hari = series.harian.length;
  const withDelta = S.map((b, i) => ({ ...b, dBop: i > 0 && S[i - 1].bop ? b.bop / (b.hari || 1) / (S[i - 1].bop / (S[i - 1].hari || 1)) - 1 : null }));

  return (
    <div className="space-y-4">
      <PageHeader title="Biaya Overhead Pabrik (BOP)" subtitle="Biaya tidak langsung produksi. Tenaga kerja langsung dipisahkan dan tidak dihitung sebagai BOP" />
      <Notice kind="info" title="Anti hitung ganda">BOP sudah menjadi bagian HPP produksi. Beban operasional (administrasi, pemasaran, transportasi) adalah kelompok biaya terpisah dan tidak berisi BOP.</Notice>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard title="Total BOP" value={m.bop} icon="Zap" tone="amber" hint={rp(m.bop)} sub="Gas + listrik + air + pemeliharaan + penyusutan" />
        <StatCard title="Rata-rata BOP / hari" value={hari ? m.bop / hari : null} icon="CalendarDays" sub={`${hari} hari produksi`} />
        <StatCard title="BOP terhadap Omzet" value={m.bopPct} f="pct" icon="Percent" tone={tBop != null && m.bopPct != null && m.bopPct > tBop ? 'red' : 'green'} sub={tBop != null ? `Target ≤ ${pct(tBop, 0)}` : 'Target belum tersedia'} />
        <StatCard title="Tenaga Kerja Langsung" value={m.tkl} icon="Users" hint={rp(m.tkl)} sub="Kategori terpisah, bukan BOP" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Section title="Rincian BOP per Kelompok" className="xl:col-span-1">
          <div className="overflow-x-auto rounded-lg border border-navy-100"><table className="min-w-full"><thead><tr><th className="th">Kelompok</th><th className="th text-right">Nilai</th><th className="th text-right">%</th></tr></thead><tbody>
            {KOMP.map(([k, n]) => <tr key={k}><td className="td">{n}</td><td className="td text-right tabular-nums">{rp(m[k])}</td><td className="td text-right">{pct(m.bop ? m[k] / m.bop : null)}</td></tr>)}
            <tr><td className="td">Biaya pendukung produksi lainnya</td><td className="td text-right"><NA small /></td><td className="td" /></tr>
            <tr className="bg-navy-50 font-semibold"><td className="td">Total BOP</td><td className="td text-right tabular-nums">{rp(m.bop)}</td><td className="td text-right">100%</td></tr>
          </tbody></table></div>
        </Section>
        <Section title="BOP per Periode" className="xl:col-span-2" actions={gTabs}>
          <ChartBox empty={!stacked.length}><BarChart data={stacked}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 11 }} />{KOMP.map(([k, n], i) => <Bar key={k} dataKey={k} name={n} stackId="a" fill={SERIES[i]} />)}</BarChart></ChartBox>
        </Section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="BOP terhadap Omzet" subtitle="Dibanding target" actions={gTabs}>
          <ChartBox empty={!S.length}><ComposedChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis {...axisProps} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} width={40} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => pct(v)} /><Line type="monotone" dataKey="bopPct" name="BOP / omzet" stroke={COLORS.green} strokeWidth={2.5} dot={g !== 'harian'} />{tBop != null && <ReferenceLine y={tBop} stroke={COLORS.red} strokeDasharray="5 4" label={{ value: `Target ${pct(tBop, 0)}`, fontSize: 11, fill: COLORS.red, position: 'insideTopRight' }} />}</ComposedChart></ChartBox>
        </Section>
        <Section title="BOP per Unit Usaha">
          <DataTable searchable={false} exportName={false} rowKey={(r) => r.unit.kode} rows={perUnit} columns={[{ key: 'n', label: 'Unit', value: (r) => r.unit.nama }, { key: 'bop', label: 'BOP', align: 'right', value: (r) => r.m.bop, fmt: rp }, { key: 'pct', label: 'BOP / omzet', align: 'right', value: (r) => r.m.bopPct, fmt: (v) => pct(v) }]} />
        </Section>
      </div>

      <Section title="Perbandingan BOP Antarperiode" subtitle="Perubahan dihitung dari rata-rata BOP per hari agar adil untuk periode dengan jumlah hari berbeda">
        <DataTable exportName={`bop-${g}`} rowKey={(r) => r.key} rows={withDelta} pageSize={12} columns={[{ key: 'label', label: 'Periode' }, { key: 'hari', label: 'Hari', align: 'right' }, { key: 'bop', label: 'BOP', align: 'right', fmt: rp }, { key: 'rata', label: 'BOP/hari', align: 'right', value: (r) => r.bop / (r.hari || 1), fmt: rp }, { key: 'bopPct', label: 'BOP / omzet', align: 'right', fmt: (v) => pct(v) }, { key: 'dBop', label: 'Perubahan vs sebelumnya', align: 'right', render: (r) => (r.dBop == null ? <span className="text-navy-400">n/a</span> : <Delta v={r.dBop} invert />), fmt: (v) => (v == null ? 'n/a' : pct(v)) }]} />
      </Section>
    </div>
  );
}
