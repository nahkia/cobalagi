import React, { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { axisRp, num, pct, pctSigned, rp, tgl } from '../lib/format.js';
import { COLORS, Delta, Notice, NA, PageHeader, Progress, SERIES, Section, StatCard, Tabs, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, GRANS } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';

export default function Omzet() {
  const { model, unitName } = useApp();
  const { m, series, rows, perUnit } = model;
  const [g, setG] = useState('harian');

  const yearly = useMemo(() => {
    const mp = new Map();
    rows.penjualan.forEach((r) => { const y = r.tanggal.slice(0, 4); const o = mp.get(y) || { key: y, label: y, omzet: 0, retur: 0, diskon: 0, bersih: 0, qty: 0, hari: new Set() }; o.omzet += r.bruto; o.retur += r.returNilai; o.diskon += r.diskon; o.bersih += r.bersih; o.qty += r.qty; o.hari.add(r.tanggal); mp.set(y, o); });
    return [...mp.values()].map((o) => ({ ...o, hari: o.hari.size, growth: null }));
  }, [rows.penjualan]);
  const data = g === 'tahunan' ? yearly : series[g];

  const produk = useMemo(() => {
    const mp = new Map();
    rows.penjualan.forEach((r) => { const o = mp.get(r.produk) || { produk: r.produk, qty: 0, omzet: 0, bersih: 0, retur: 0 }; o.qty += r.qty; o.omzet += r.bruto; o.bersih += r.bersih; o.retur += r.returQty; mp.set(r.produk, o); });
    return [...mp.values()].sort((a, b) => b.omzet - a.omzet);
  }, [rows.penjualan]);

  const jenis = [{ name: 'Tunai', value: m.tunai }, { name: 'Kredit', value: m.kredit }];
  const cols = [
    { key: 'label', label: 'Periode' },
    { key: 'omzet', label: 'Omzet', align: 'right', fmt: rp }, { key: 'retur', label: 'Retur', align: 'right', fmt: rp }, { key: 'diskon', label: 'Diskon', align: 'right', fmt: rp },
    { key: 'bersih', label: 'Penjualan Bersih', align: 'right', fmt: rp }, { key: 'qty', label: 'Qty (pcs)', align: 'right', fmt: num },
    { key: 'growth', label: 'Pertumbuhan rata-rata/hari', align: 'right', render: (r) => (r.growth == null ? <span className="text-navy-400">n/a</span> : <Delta v={r.growth} />), fmt: (v) => (v == null ? 'n/a' : pctSigned(v)) },
  ];
  const trx = [
    { key: 'tanggal', label: 'Tanggal', fmt: tgl }, { key: 'noTrx', label: 'No. Transaksi' }, { key: 'unit', label: 'Unit', fmt: (v) => unitName(v) }, { key: 'produk', label: 'Produk' },
    { key: 'qty', label: 'Qty', align: 'right', fmt: num }, { key: 'harga', label: 'Harga', align: 'right', fmt: rp }, { key: 'bruto', label: 'Bruto', align: 'right', fmt: rp },
    { key: 'returNilai', label: 'Retur', align: 'right', fmt: rp }, { key: 'diskon', label: 'Diskon', align: 'right', fmt: rp }, { key: 'bersih', label: 'Bersih', align: 'right', fmt: rp },
    { key: 'jenis', label: 'Jenis', render: (r) => <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${r.jenis === 'Kredit' ? 'bg-amber-50 text-amber-800' : 'bg-leaf-50 text-leaf-700'}`}>{r.jenis}</span> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Omzet Penjualan" subtitle="Omzet berdasarkan transaksi penjualan (bukan penerimaan kas); penjualan kredit tetap masuk omzet" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard title="Omzet (bruto)" value={m.omzet} icon="TrendingUp" tone="green" hint={rp(m.omzet)} sub={`${num(m.trx)} transaksi · ${num(m.qty)} pcs`} />
        <StatCard title="Retur Penjualan" value={m.retur} icon="Undo2" tone="red" hint={rp(m.retur)} sub={`${num(m.returQty)} pcs · ${pct(m.omzet ? m.retur / m.omzet : null, 2) ?? '-'} omzet`} />
        <StatCard title="Diskon Penjualan" value={m.diskon} icon="Percent" tone="amber" hint={rp(m.diskon)} sub={`${pct(m.omzet ? m.diskon / m.omzet : null, 2) ?? '-'} omzet`} />
        <StatCard title="Penjualan Bersih" value={m.bersih} icon="Receipt" hint={rp(m.bersih)} sub="Omzet − retur − diskon" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Section title="Pertumbuhan Omzet" className="xl:col-span-2" actions={<Tabs size="sm" tabs={[...GRANS, { id: 'tahunan', label: 'Tahunan' }]} value={g} onChange={setG} />}>
          <ChartBox empty={!data.length}><ComposedChart data={data}><defs><linearGradient id="gO2" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={COLORS.green} stopOpacity={0.3} /><stop offset="95%" stopColor={COLORS.green} stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} width={40} /><Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n.includes('%') ? pct(v) : rp(v))} /><Legend wrapperStyle={{ fontSize: 12 }} /><Area yAxisId="l" type="monotone" dataKey="omzet" name="Omzet" stroke={COLORS.green} strokeWidth={2} fill="url(#gO2)" /><Line yAxisId="r" type="monotone" dataKey="growth" name="Pertumbuhan (%)" stroke={COLORS.navy} strokeWidth={1.5} dot={false} connectNulls /></ComposedChart></ChartBox>
          {g === 'tahunan' || (g === 'bulanan' && data.length < 2) ? <p className="mt-2 text-xs text-navy-500">Pertumbuhan antar-{g === 'tahunan' ? 'tahun' : 'bulan'}: <NA small /> (dataset baru memuat satu {g === 'tahunan' ? 'tahun' : 'bulan'}).</p> : <p className="mt-2 text-xs text-navy-500">Pertumbuhan dihitung dari rata-rata omzet per hari dibanding periode sebelumnya, agar minggu parsial (mis. 29–31 Jan) tidak menyesatkan.</p>}
        </Section>
        <Section title="Penjualan Tunai dan Kredit" subtitle="Berdasarkan penjualan bersih">
          <ChartBox h={200} empty={!m.bersih}><PieChart><Pie data={jenis} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}><Cell fill={COLORS.navy} /><Cell fill={COLORS.green} /></Pie><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart></ChartBox>
          <div className="space-y-1 text-sm"><div className="flex justify-between"><span>Tunai</span><b>{rp(m.tunai)} ({pct(m.bersih ? m.tunai / m.bersih : null) ?? '-'})</b></div><div className="flex justify-between"><span>Kredit</span><b>{rp(m.kredit)} ({pct(m.bersih ? m.kredit / m.bersih : null) ?? '-'})</b></div></div>
        </Section>
      </div>

      <Section title={`Rekap Omzet ${g === 'harian' ? 'Harian' : g === 'mingguan' ? 'Mingguan' : g === 'bulanan' ? 'Bulanan' : 'Tahunan'}`}>
        <DataTable columns={cols} rows={data} rowKey={(r) => r.key} exportName={`omzet-${g}`} pageSize={12} footer={{ label: 'Total', omzet: rp(m.omzet), retur: rp(m.retur), diskon: rp(m.diskon), bersih: rp(m.bersih), qty: num(m.qty), growth: '' }} />
      </Section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Omzet berdasarkan Unit Usaha">
          <DataTable searchable={false} exportName={false} pageSize={8} rowKey={(r) => r.unit.kode} rows={perUnit} columns={[{ key: 'n', label: 'Unit', value: (r) => r.unit.nama }, { key: 'omzet', label: 'Omzet', align: 'right', value: (r) => r.m.omzet, fmt: rp }, { key: 'bersih', label: 'Penjualan Bersih', align: 'right', value: (r) => r.m.bersih, fmt: rp }, { key: 'sh', label: 'Kontribusi', align: 'right', value: (r) => (m.omzet ? r.m.omzet / m.omzet : null), fmt: pct }]} />
        </Section>
        <Section title="Omzet berdasarkan Jenis Produk">
          <ChartBox h={170} empty={!produk.length}><BarChart data={produk} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis type="number" {...axisProps} tickFormatter={axisRp} /><YAxis type="category" dataKey="produk" {...axisProps} width={90} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Bar dataKey="omzet" name="Omzet" fill={COLORS.green} radius={[0, 3, 3, 0]}>{produk.map((p, i) => <Cell key={p.produk} fill={SERIES[i % SERIES.length]} />)}</Bar></BarChart></ChartBox>
          <DataTable searchable={false} exportName={false} pageSize={8} rowKey={(r) => r.produk} rows={produk} columns={[{ key: 'produk', label: 'Produk' }, { key: 'qty', label: 'Qty', align: 'right', fmt: num }, { key: 'omzet', label: 'Omzet', align: 'right', fmt: rp }, { key: 'bersih', label: 'Bersih', align: 'right', fmt: rp }]} />
        </Section>
        <Section title="Omzet berdasarkan Pelanggan"><NA /><p className="mt-2 text-sm text-navy-600">Sheet penjualan belum memuat identitas pelanggan. Tambahkan kolom <i>Pelanggan</i> pada data transaksi untuk mengaktifkan analisis ini.</p></Section>
        <Section title="Target dan Realisasi Omzet">
          <div className="space-y-3">
            <Progress label="Realisasi omzet terhadap target" value={m.pencapaianOmzet} right={m.pencapaianOmzet == null ? 'DATA BELUM TERSEDIA' : pct(m.pencapaianOmzet)} />
            <div className="grid grid-cols-3 gap-2 text-sm"><div><div className="text-xs text-navy-500">Target</div><b>{rp(m.targetOmzet) ?? <NA small />}</b></div><div><div className="text-xs text-navy-500">Realisasi</div><b>{rp(m.omzet)}</b></div><div><div className="text-xs text-navy-500">Selisih</div><b>{m.targetOmzet == null ? <NA small /> : rp(m.omzet - m.targetOmzet)}</b></div></div>
            {m.targetOmzet == null && <Notice kind="warn">Target hanya tersedia per bulan; pilih bulan penuh atau aktifkan alokasi proporsional.</Notice>}
          </div>
        </Section>
      </div>

      <Section><DataTable title="Tabel Transaksi Penjualan" columns={trx} rows={rows.penjualan} exportName="transaksi-penjualan" pageSize={12} /></Section>
    </div>
  );
}
