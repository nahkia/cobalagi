import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { axisRp, num, pct, rp, tgl } from '../lib/format.js';
import { COLORS, NA, Notice, PageHeader, SERIES, Section, StatCard, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, useGran } from '../components/charts.jsx';
import DataTable from '../components/DataTable.jsx';

export default function Hpp() {
  const { model, unitName } = useApp();
  const { m, series, rows } = model;
  const [g, , gTabs] = useGran('mingguan');
  const S = series[g];
  const tot = m.biayaProduksi;
  const komp = [
    { nama: 'Kedelai', v: m.kedelai }, { nama: 'Ragi', v: m.ragi }, { nama: 'Plastik dan kemasan', v: m.plastik }, { nama: 'Bahan pendukung lainnya', v: null },
    { nama: 'Tenaga kerja langsung', v: m.tkl }, { nama: 'Overhead produksi dialokasikan (BOP)', v: m.bop },
  ];
  const pie = komp.filter((k) => k.v).map((k) => ({ name: k.nama, value: k.v }));
  const beli = [
    { bahan: 'Kedelai', beli: m.beliKedelai, pakai: m.kedelai }, { bahan: 'Ragi', beli: m.beliRagi, pakai: m.ragi }, { bahan: 'Plastik dan kemasan', beli: m.beliPlastik, pakai: m.plastik },
  ];
  const cols = [
    { key: 'tanggal', label: 'Tanggal', fmt: tgl }, { key: 'unit', label: 'Unit', fmt: (v) => unitName(v) },
    { key: 'jumlah', label: 'Produksi (pcs)', align: 'right', fmt: num }, { key: 'gagal', label: 'Gagal', align: 'right', fmt: num }, { key: 'layak', label: 'Layak jual', align: 'right', fmt: num },
    { key: 'kedelaiRp', label: 'Kedelai (Rp)', align: 'right', fmt: rp }, { key: 'ragiRp', label: 'Ragi (Rp)', align: 'right', fmt: rp }, { key: 'plastikRp', label: 'Plastik (Rp)', align: 'right', fmt: rp },
  ];
  const comp = [
    { key: 'label', label: 'Periode' }, { key: 'biayaProduksi', label: 'Biaya produksi (HPP produksi)', align: 'right', fmt: rp }, { key: 'produksi', label: 'Produksi (pcs)', align: 'right', fmt: num },
    { key: 'hppPcs', label: 'HPP/pcs produksi', align: 'right', fmt: rp }, { key: 'qty', label: 'Terjual (pcs)', align: 'right', fmt: num }, { key: 'hpp', label: 'HPP penjualan', align: 'right', fmt: rp }, { key: 'hppPct', label: 'HPP / omzet', align: 'right', fmt: pct },
  ];
  const gagalPct = m.produksi ? m.gagal / m.produksi : null;

  return (
    <div className="space-y-4">
      <PageHeader title="Harga Pokok Produksi (HPP)" subtitle="Biaya produksi dihitung dari pemakaian bahan, bukan pembelian bahan" />
      <Notice kind="info" title="Cara membaca HPP">
        <b>HPP produksi</b> = bahan baku terpakai + tenaga kerja langsung + BOP dialokasikan. <b>HPP penjualan</b> = HPP per pcs produksi × pcs terjual (metode rata-rata; estimasi karena belum ada data persediaan barang jadi/WIP). Pembelian bahan baku tidak otomatis menjadi HPP; selisihnya menambah persediaan.
      </Notice>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Biaya Produksi" value={m.biayaProduksi} icon="Factory" hint={rp(m.biayaProduksi)} sub="HPP produksi" />
        <StatCard title="Total Hasil Produksi" raw={`${num(m.produksi)} pcs`} icon="Boxes" tone="green" sub={`${num(m.layak)} pcs layak jual`} />
        <StatCard title="Produk Gagal" raw={`${num(m.gagal)} pcs`} icon="PackageX" tone="red" sub={`${pct(gagalPct, 2) ?? '-'} dari produksi`} />
        <StatCard title="HPP per pcs" value={m.hppPerPcs} f="rp" icon="Calculator" hint="Biaya produksi ÷ hasil produksi" sub={`Per pcs layak jual: ${rp(m.hppPerPcsLayak) ?? '-'}`} />
        <StatCard title="HPP Penjualan" value={m.hppPenjualan} icon="ShoppingCart" tone="amber" hint={rp(m.hppPenjualan)} sub={`${num(m.qty)} pcs terjual`} />
        <StatCard title="HPP terhadap Penjualan" value={m.hppPct} f="pct" icon="Percent" sub="HPP penjualan ÷ omzet" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Section title="Komposisi Biaya Produksi" className="xl:col-span-2">
          <div className="overflow-x-auto rounded-lg border border-navy-100"><table className="min-w-full"><thead><tr><th className="th">Komponen</th><th className="th text-right">Nilai</th><th className="th text-right">% dari total</th><th className="th text-right">Per pcs produksi</th></tr></thead><tbody>
            {komp.map((k) => <tr key={k.nama}><td className="td">{k.nama}</td><td className="td text-right tabular-nums">{k.v == null ? <NA small /> : rp(k.v)}</td><td className="td text-right">{k.v == null ? '' : pct(tot ? k.v / tot : null)}</td><td className="td text-right">{k.v == null ? '' : m.produksi ? rp(k.v / m.produksi) : '-'}</td></tr>)}
            <tr className="bg-navy-50 font-semibold"><td className="td">Total biaya produksi</td><td className="td text-right tabular-nums">{rp(tot)}</td><td className="td text-right">100%</td><td className="td text-right">{rp(m.hppPerPcs)}</td></tr>
          </tbody></table></div>
          <p className="mt-2 text-xs text-navy-500">Tenaga kerja langsung dipisahkan dari BOP sesuai klasifikasi di sumber data. BOP di sini sama dengan yang tampil di menu BOP (tidak dihitung dua kali).</p>
        </Section>
        <Section title="Proporsi Biaya">
          <ChartBox h={250} empty={!pie.length}><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{pie.map((p, i) => <Cell key={p.name} fill={SERIES[i % SERIES.length]} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ChartBox>
        </Section>
      </div>

      <Section title="HPP Produksi vs HPP Penjualan" subtitle="Harga pokok barang yang benar-benar terjual dipisahkan dari biaya produksi periode">
        <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {[['Biaya produksi (HPP produksi)', rp(m.biayaProduksi)], ['Hasil produksi', `${num(m.produksi)} pcs`], ['HPP per pcs', rp(m.hppPerPcs)], ['Pcs terjual', `${num(m.qty)} pcs`], ['HPP penjualan (masuk laba rugi)', m.hppPenjualan == null ? null : rp(m.hppPenjualan)]].map(([k, v]) => <div key={k} className="rounded-lg bg-navy-50 p-3"><div className="text-xs text-navy-500">{k}</div><div className="font-bold">{v ?? <NA small />}</div></div>)}
        </div>
        <div className="mt-2 text-sm text-navy-700">Biaya produksi yang belum terjual (masuk persediaan barang jadi): <b>{m.biayaBelumTerjual == null ? <NA small /> : rp(m.biayaBelumTerjual)}</b></div>
        <div className="mt-2 text-xs text-navy-500">HPP per produk (Tempe Besar vs Tempe Kecil): <NA small /> produksi dicatat sebagai satu jenis “Tempe campuran”.</div>
      </Section>

      <Section title="Perbandingan HPP Antarperiode" actions={gTabs}>
        <ChartBox empty={!S.length}><ComposedChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axisProps} tickFormatter={axisRp} width={52} /><YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => `${Math.round(v).toLocaleString('id-ID')}`} width={44} /><Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n.includes('pcs') ? rp(v) : rp(v))} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar yAxisId="l" dataKey="biayaProduksi" name="Biaya produksi" fill={COLORS.navy3} radius={[3, 3, 0, 0]} /><Bar yAxisId="l" dataKey="hpp" name="HPP penjualan" fill={COLORS.green} radius={[3, 3, 0, 0]} /><Line yAxisId="r" type="monotone" dataKey="hppPcs" name="HPP/pcs (Rp)" stroke={COLORS.navy} strokeWidth={2} dot={g !== 'harian'} /></ComposedChart></ChartBox>
        <div className="mt-3"><DataTable searchable={false} exportName={`hpp-${g}`} title={`Tabel HPP ${g}`} columns={comp} rows={S} rowKey={(r) => r.key} pageSize={12} /></div>
      </Section>

      <Section title="Pembelian vs Pemakaian Bahan Baku" subtitle="Hanya pemakaian bahan yang menjadi biaya produksi">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartBox h={220}><BarChart data={beli}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="bahan" {...axisProps} /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="beli" name="Pembelian" fill={COLORS.navy} radius={[3, 3, 0, 0]} /><Bar dataKey="pakai" name="Pemakaian (masuk HPP)" fill={COLORS.green} radius={[3, 3, 0, 0]} /></BarChart></ChartBox>
          <DataTable searchable={false} exportName={false} rowKey={(r) => r.bahan} rows={beli} columns={[{ key: 'bahan', label: 'Bahan' }, { key: 'beli', label: 'Pembelian', align: 'right', fmt: rp }, { key: 'pakai', label: 'Pemakaian', align: 'right', fmt: rp }, { key: 'sel', label: 'Selisih (ke persediaan)', align: 'right', value: (r) => r.beli - r.pakai, fmt: rp }]} footer={{ bahan: 'Total', beli: rp(m.beliTotal), pakai: rp(m.bahan), sel: rp(m.beliTotal - m.bahan) }} />
        </div>
        {m.kedelaiKg > 0 && m.beliKedelai > 0 && m.kedelai < m.beliKedelai * 0.1 && <div className="mt-3"><Notice kind="warn" title="Periksa kualitas data pemakaian kedelai">Nilai kedelai terpakai hanya {rp(m.kedelai)} ({m.kedelaiKg.toFixed(2).replace('.', ',')} kg) dibanding pembelian {rp(m.beliKedelai)}. Kemungkinan satuan/skala kolom pemakaian pada sumber keliru; HPP bisa terlalu rendah. Dashboard tetap memakai data apa adanya.</Notice></div>}
      </Section>

      <Section><DataTable title="Data Produksi Harian" columns={cols} rows={rows.produksi} exportName="produksi-harian" pageSize={10} /></Section>
    </div>
  );
}
