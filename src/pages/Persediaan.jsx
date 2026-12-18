import React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../store.jsx';
import { monthCoverage, selectNeraca } from '../lib/calc.js';
import { axisRp, num, rp, tgl } from '../lib/format.js';
import { COLORS, NA, Notice, PageHeader, Section, StatCard, axisProps, tooltipStyle } from '../components/ui.jsx';
import { ChartBox, useGran } from '../components/charts.jsx';

export default function Persediaan() {
  const { db, model } = useApp();
  const { m, series } = model;
  const [g, , gTabs] = useGran('mingguan');
  const S = series[g];
  const n = selectNeraca(db, model.kodes, model.range?.to);
  const penuh = n && monthCoverage(model.match, n.tanggal.slice(0, 7)) === 1;
  const mutasiBB = m.beliTotal - m.bahan;
  const stokAwalTersirat = n && penuh ? n.persediaan - mutasiBB : null;
  const mutasiFG = m.layak - m.qty;

  const Row = ({ l, v, f = rp, na, note }) => (
    <tr><td className="td">{l}</td><td className="td text-right tabular-nums">{na ? <NA small /> : f(v)}</td><td className="td text-xs text-navy-500 whitespace-normal">{note}</td></tr>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Persediaan" subtitle="Bahan baku, barang dalam proses, dan barang jadi dipisahkan" />
      <Notice kind="warn" title="Keterbatasan data">Sumber tidak memuat stok awal maupun stok akhir per jenis persediaan (bahan baku, WIP, barang jadi). Stok awal/akhir ditandai DATA BELUM TERSEDIA; yang ditampilkan hanya mutasi yang dapat dihitung dari transaksi dan total persediaan dari neraca.</Notice>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard title="Nilai Persediaan (neraca)" value={n?.persediaan ?? null} icon="Boxes" hint={rp(n?.persediaan)} sub={n ? `Total, posisi ${tgl(n.tanggal)} · belum dirinci per jenis` : ''} />
        <StatCard title="Pembelian Bahan Baku" value={m.beliTotal} icon="ShoppingBasket" hint={rp(m.beliTotal)} sub="Tambah persediaan, bukan HPP" />
        <StatCard title="Pemakaian Bahan Baku" value={m.bahan} icon="Flame" tone="amber" hint={rp(m.bahan)} sub="Masuk HPP produksi" />
        <StatCard title="Hasil Produksi" raw={`${num(m.produksi)} pcs`} icon="Factory" tone="green" sub={`${num(m.layak)} layak · ${num(m.gagal)} gagal`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Section title="Bahan Baku" subtitle="Nilai (Rp)">
          <div className="overflow-x-auto"><table className="min-w-full"><tbody>
            <Row l="Stok awal" na note="Belum ada saldo awal di sumber" />
            <Row l="(+) Pembelian bahan baku" v={m.beliTotal} />
            <Row l="(−) Pemakaian bahan baku" v={m.bahan} />
            <Row l="Perubahan bersih persediaan bahan" v={mutasiBB} note="Pembelian − pemakaian" />
            <Row l="Stok akhir" na note="Tidak dapat dihitung tanpa stok awal" />
          </tbody></table></div>
          {stokAwalTersirat != null && <p className="mt-2 rounded bg-navy-50 p-2 text-xs text-navy-600">Turunan (bukan data input): bila total persediaan neraca {rp(n.persediaan)} dikurangi perubahan bersih {rp(mutasiBB)}, saldo awal tersirat = <b>{rp(stokAwalTersirat)}</b> (total semua jenis). Mohon dikonfirmasi dengan data saldo awal sebenarnya.</p>}
        </Section>
        <Section title="Barang Dalam Proses" subtitle="WIP">
          <div className="overflow-x-auto"><table className="min-w-full"><tbody>
            <Row l="Stok awal WIP" na /><Row l="Stok akhir WIP" na /><Row l="Nilai persediaan WIP" na note="Produksi dicatat harian sebagai hasil jadi (siklus fermentasi ±2 hari belum dimodelkan)" />
          </tbody></table></div>
        </Section>
        <Section title="Barang Jadi" subtitle="Pcs">
          <div className="overflow-x-auto"><table className="min-w-full"><tbody>
            <Row l="Stok awal" na note="Belum ada di sumber" />
            <Row l="(+) Hasil produksi layak jual" v={m.layak} f={num} />
            <Row l="(−) Penjualan (pcs)" v={m.qty} f={num} />
            <Row l="Perubahan bersih barang jadi" v={mutasiFG} f={num} note="Layak − terjual" />
            <Row l="Stok akhir" na />
            <Row l="Nilai barang jadi dari produksi belum terjual" v={m.biayaBelumTerjual} note="Biaya produksi − HPP penjualan (estimasi)" na={m.biayaBelumTerjual == null} />
          </tbody></table></div>
        </Section>
      </div>

      <Section title="Pergerakan Persediaan" subtitle="Pembelian & pemakaian bahan baku (Rp) dan produksi vs penjualan (pcs)" actions={gTabs}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartBox h={260} empty={!S.length}><BarChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis {...axisProps} tickFormatter={axisRp} width={52} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => rp(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="beli" name="Pembelian bahan" fill={COLORS.navy} radius={[3, 3, 0, 0]} /><Bar dataKey="bahan" name="Pemakaian bahan" fill={COLORS.green} radius={[3, 3, 0, 0]} /></BarChart></ChartBox>
          <ChartBox h={260} empty={!S.length}><BarChart data={S}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" /><YAxis {...axisProps} width={44} /><Tooltip contentStyle={tooltipStyle} formatter={(v) => `${num(v)} pcs`} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="produksi" name="Produksi (pcs)" fill={COLORS.navy2} radius={[3, 3, 0, 0]} /><Bar dataKey="qty" name="Terjual (pcs)" fill={COLORS.green} radius={[3, 3, 0, 0]} /></BarChart></ChartBox>
        </div>
      </Section>
    </div>
  );
}
