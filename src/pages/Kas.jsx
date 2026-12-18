import React, { useMemo } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Legend, Line, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { kasSeries, selectNeraca } from '../lib/calc.js';
import { axisRp, rp, tgl } from '../lib/format.js';
import { COLORS, NA, Notice, PageHeader, Section, StatCard, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';

const BUCKETS = ['1–7 hari', '8–14 hari', '15–30 hari', 'Lebih dari 30 hari'];

export default function Kas() {
  const { db, model, unitName } = useApp();
  const { m, series, rows } = model;
  const n = selectNeraca(db, model.kodes, model.range?.to);
  const ks = useMemo(() => kasSeries(db, model.kodes, model.match), [db, model]);
  const kredit = useMemo(() => { let cum = 0; return series.harian.map((b) => { cum += b.kredit; return { label: b.label, kredit: b.kredit, kumulatif: cum }; }); }, [series.harian]);
  const kasRows = ks.series;

  return (
    <div className="space-y-4">
      <PageHeader title="Kas, Bank, dan Piutang" subtitle="Posisi kas dan piutang pada tanggal neraca, serta arus kas harian" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard title="Saldo Kas" value={n?.kas ?? null} icon="Wallet" tone="green" hint={rp(n?.kas)} sub={n ? `Kas dan setara kas · ${tgl(n.tanggal)}` : ''} />
        <StatCard title="Saldo Bank" raw={null} icon="Landmark" sub="Sumber hanya memuat “Kas dan Setara Kas” gabungan" />
        <StatCard title="Penerimaan" value={m.kasMasuk} icon="ArrowDownToLine" tone="green" hint={rp(m.kasMasuk)} sub="Periode terfilter" />
        <StatCard title="Pengeluaran" value={m.kasKeluar} icon="ArrowUpFromLine" tone="red" hint={rp(m.kasKeluar)} sub={`Arus kas bersih ${rp(m.kasNet)}`} />
        <StatCard title="Piutang Berjalan" value={n?.piutang ?? null} icon="HandCoins" tone="amber" hint={rp(n?.piutang)} sub={n ? `Saldo piutang usaha · ${tgl(n.tanggal)}` : ''} />
        <StatCard title="Piutang Bermasalah" raw={null} icon="TriangleAlert" tone="red" sub="Butuh umur piutang & riwayat pembayaran" />
        <StatCard title="Penjualan Kredit Periode Ini" value={m.kredit} icon="CreditCard" hint={rp(m.kredit)} sub="Pertambahan piutang baru (bersih)" />
        <StatCard title="Penjualan Tunai Periode Ini" value={m.tunai} icon="Banknote" hint={rp(m.tunai)} sub="Diakui omzet saat transaksi" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Perkembangan Saldo Kas" subtitle={ks.opening != null ? `Saldo awal tersirat ${rp(ks.opening)} (turunan: saldo neraca − mutasi kas)` : 'Saldo awal tidak tersedia'}>
          <ChartBox empty={!kasRows.length}><ComposedChart data={kasRows}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar yAxisId="l" dataKey="masuk" name="Penerimaan" fill={COLORS.green} radius={[2, 2, 0, 0]} /><Bar yAxisId="l" dataKey="keluar" name="Pengeluaran" fill={COLORS.navy3} radius={[2, 2, 0, 0]} />{ks.opening != null && <Line yAxisId="r" type="monotone" dataKey="saldo" name="Saldo kas" stroke={COLORS.navy} strokeWidth={2.5} dot={false} />}</ComposedChart></ChartBox>
        </Section>
        <Section title="Perkembangan Piutang" subtitle="Saldo piutang per hari tidak tersedia; ditampilkan tambahan piutang baru dari penjualan kredit">
          <ChartBox empty={!kredit.length}><ComposedChart data={kredit}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar yAxisId="l" dataKey="kredit" name="Penjualan kredit harian" fill={COLORS.amber} radius={[2, 2, 0, 0]} /><Line yAxisId="r" type="monotone" dataKey="kumulatif" name="Kumulatif kredit" stroke={COLORS.navy} strokeWidth={2} dot={false} /></ComposedChart></ChartBox>
        </Section>
      </div>

      <Section title="Umur Piutang" subtitle={n ? `Total piutang usaha per ${tgl(n.tanggal)}: ${rp(n.piutang)}` : ''}>
        <div className="overflow-x-auto rounded-lg border border-navy-100"><table className="min-w-full"><thead><tr><th className="th">Kelompok umur</th><th className="th text-right">Nilai piutang</th></tr></thead><tbody>
          {BUCKETS.map((b) => <tr key={b}><td className="td">{b}</td><td className="td text-right"><NA small /></td></tr>)}
          <tr className="bg-navy-50 font-semibold"><td className="td">Total piutang usaha (neraca)</td><td className="td text-right tabular-nums">{rp(n?.piutang) ?? <NA small />}</td></tr>
        </tbody></table></div>
        <div className="mt-3"><Notice kind="warn" title="Data yang dibutuhkan">Umur piutang, piutang bermasalah, dan riwayat pembayaran pelanggan membutuhkan data per faktur: pelanggan, tanggal faktur/jatuh tempo, dan pembayaran. Sumber hanya memuat saldo piutang total, jadi pengelompokan umur tidak dibuat.</Notice></div>
        <div className="mt-3 text-sm text-navy-700">Riwayat pembayaran pelanggan: <NA small /></div>
      </Section>

      <Section><DataTable title="Arus Kas Harian" subtitle={ks.opening != null ? 'Saldo dihitung dari saldo awal tersirat (turunan)' : undefined} exportName="kas-harian" rowKey={(r) => r.tanggal} rows={kasRows} pageSize={12} columns={[{ key: 'tanggal', label: 'Tanggal', fmt: tgl }, { key: 'masuk', label: 'Penerimaan', align: 'right', fmt: rp }, { key: 'keluar', label: 'Pengeluaran', align: 'right', fmt: rp }, { key: 'net', label: 'Bersih', align: 'right', fmt: rp }, { key: 'saldo', label: 'Saldo kas (turunan)', align: 'right', render: (r) => (r.saldo == null ? <NA small /> : rp(r.saldo)), fmt: (v) => (v == null ? 'DATA BELUM TERSEDIA' : rp(v)) }]} /></Section>
    </div>
  );
}
