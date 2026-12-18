import React, { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, FileText, Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { extractSheetId } from '../lib/gsheets.js';
import { useApp } from '../store.jsx';
import { TABLES, TABLE_ORDER, label } from '../data/schemas.js';
import { runChecks } from '../lib/calc.js';
import { parseCsv, parseWorkbook } from '../lib/excelImport.js';
import { templateSheets } from '../lib/templateIO.js';
import { exportPdf, exportXlsx, safeRun } from '../lib/exportUtils.js';
import { num, rp, tgl } from '../lib/format.js';
import { Icon, Modal, NA, Notice, PageHeader, Section, Tabs, useConfirm } from '../components/ui.jsx';
import DataTable from '../components/DataTable.jsx';
import { ROLES } from '../lib/roles.js';
import { statement } from './LabaRugi.jsx';

const TABS = [{ id: 'data', label: 'Data' }, { id: 'sumber', label: 'Sumber Spreadsheet' }, { id: 'impor', label: 'Impor / Ekspor' }, { id: 'riwayat', label: 'Riwayat Perubahan' }, { id: 'kualitas', label: 'Kualitas Data' }, { id: 'akses', label: 'Hak Akses' }, { id: 'arsitektur', label: 'Arsitektur & Integrasi' }, { id: 'pengaturan', label: 'Pengaturan' }];

export default function DataPengaturan() {
  const { perms } = useApp();
  const [tab, setTab] = useState('data');
  return (
    <div className="space-y-4">
      <PageHeader title="Data dan Pengaturan" subtitle="Kelola data, impor/ekspor, riwayat perubahan, validasi, hak akses, dan arsitektur integrasi" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'data' && <DataTab />}
      {tab === 'sumber' && (perms.import ? <SourcesTab /> : <Notice kind="warn">Peran {perms.label} tidak dapat mengatur sumber data.</Notice>)}
      {tab === 'impor' && (perms.import ? <ImportTab /> : <Notice kind="warn">Peran {perms.label} tidak memiliki hak impor.</Notice>)}
      {tab === 'riwayat' && <HistoryTab />}
      {tab === 'kualitas' && <QualityTab />}
      {tab === 'akses' && <AccessTab />}
      {tab === 'arsitektur' && <ArchTab />}
      {tab === 'pengaturan' && <SettingsTab />}
    </div>
  );
}

/* ---------- CRUD ---------- */
function DataTab() {
  const { db, crud, perms: p0, unitName, live } = useApp();
  const perms = { ...p0, edit: p0.edit && !live };
  const [t, setT] = useState('penjualan');
  const [form, setForm] = useState(null); // {mode, row}
  const [ask, confirmNode] = useConfirm();
  const def = TABLES[t];
  const cols = useMemo(() => [
    ...def.fields.filter((f) => !f.optional || t === 'penjualan').map((f) => ({ key: f.k, label: label(f), align: f.t === 'number' ? 'right' : undefined, value: (r) => (f.k === 'antarunit' ? (r.antarunit ? 'Ya' : 'Tidak') : r[f.k]), fmt: (v, r) => (f.t === 'unit' ? unitName(v) : f.t === 'date' ? tgl(v) : f.t === 'number' && typeof v === 'number' ? (Math.abs(v) < 1 && v !== 0 ? String(v) : num(v)) : String(v)) })),
    ...(perms.edit ? [{ key: '_a', label: 'Aksi', value: () => '', render: (r) => <div className="flex gap-1"><button className="btn !px-2 !py-1" title="Edit" onClick={() => setForm({ mode: 'edit', row: r })}><Pencil className="h-3.5 w-3.5" /></button><button className="btn !px-2 !py-1 !text-red-600" title="Hapus" onClick={() => ask(`Hapus data ini dari ${def.label}? Tindakan tercatat di riwayat perubahan.`, () => crud.remove(t, r.id))}><Trash2 className="h-3.5 w-3.5" /></button></div> }] : []),
  ], [t, perms.edit, db.units]);
  return (
    <Section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select className="input !w-auto" value={t} onChange={(e) => setT(e.target.value)}>{TABLE_ORDER.map((k) => <option key={k} value={k}>{TABLES[k].label} ({db[k].length})</option>)}</select>
        {perms.edit && <button className="btn btn-primary" onClick={() => setForm({ mode: 'add', row: {} })}><Plus className="h-4 w-4" />Tambah data</button>}
        {!perms.edit && <span className="text-xs text-navy-500">{live ? 'Data berasal dari Google Sheets: ubah data di spreadsheet, lalu sinkronkan.' : `Peran ${perms.label}: hanya lihat.`}</span>}
      </div>
      <DataTable key={t} title={def.label} columns={cols} rows={db[t]} exportName={def.sheet} pageSize={10} />
      {form && <FormModal table={t} {...form} onClose={() => setForm(null)} />}
      {confirmNode}
    </Section>
  );
}

function FormModal({ table, mode, row, onClose }) {
  const { db, crud, notify } = useApp();
  const def = TABLES[table];
  const init = () => { const o = { ...row }; def.fields.forEach((f) => { if (o[f.k] === undefined) o[f.k] = f.t === 'number' ? (f.optional ? null : 0) : f.t === 'unit' ? db.units[0]?.kode || '' : f.k === 'antarunit' ? false : f.opts?.[0] ?? ''; }); return o; };
  const [v, setV] = useState(init);
  const preview = def.compute ? def.compute(v) : v;
  const set = (k, x) => setV((s) => ({ ...s, [k]: x }));
  const save = () => {
    const miss = def.fields.filter((f) => f.req && (v[f.k] === '' || v[f.k] == null));
    if (miss.length) return notify(`Lengkapi: ${miss.map((f) => f.h).join(', ')}`, 'err');
    if (table === 'units' && mode === 'add' && db.units.some((u) => u.kode === v.kode)) return notify('Kode unit sudah dipakai', 'err');
    if ((def.fields.some((f) => f.k === 'periode' && f.req)) && !/^\d{4}-\d{2}$/.test(v.periode || '')) return notify('Periode harus berformat YYYY-MM', 'err');
    const clean = { ...v }; def.fields.forEach((f) => { if (f.t === 'number' && clean[f.k] !== null) clean[f.k] = Number(clean[f.k]) || 0; });
    if (mode === 'add') crud.add(table, clean); else crud.update(table, row.id, clean);
    onClose();
  };
  return (
    <Modal wide title={`${mode === 'add' ? 'Tambah' : 'Edit'} — ${def.label}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Batal</button><button className="btn btn-primary" onClick={save}>Simpan</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {def.fields.map((f) => (
          <label key={f.k} className="block text-sm"><span className="mb-0.5 block text-xs font-medium text-navy-600">{label(f)}{f.req && ' *'}{f.ro && ' (otomatis)'}</span>
            {f.ro ? <input className="input bg-navy-50" readOnly value={preview[f.k] ?? ''} />
              : f.t === 'unit' ? <select className="input" value={v[f.k]} onChange={(e) => set(f.k, e.target.value)}>{db.units.map((u) => <option key={u.kode} value={u.kode}>{u.nama}</option>)}</select>
              : f.k === 'antarunit' ? <select className="input" value={v.antarunit ? 'Ya' : 'Tidak'} onChange={(e) => set('antarunit', e.target.value === 'Ya')}><option>Tidak</option><option>Ya</option></select>
              : f.t === 'select' ? <select className="input" value={v[f.k]} onChange={(e) => set(f.k, e.target.value)}>{f.opts.map((o) => <option key={o}>{o}</option>)}</select>
              : <input className="input" type={f.t === 'date' ? 'date' : f.t === 'number' ? 'number' : 'text'} step="any" value={v[f.k] ?? ''} placeholder={f.hint} onChange={(e) => set(f.k, f.t === 'number' ? (e.target.value === '' ? (f.optional ? null : '') : e.target.value) : e.target.value)} />}
          </label>))}
      </div>
    </Modal>
  );
}

/* ---------- Impor / Ekspor ---------- */
function ImportTab() {
  const { db, crud, notify, live } = useApp();
  const ref = useRef(null);
  const [prev, setPrev] = useState(null); const [mode, setMode] = useState('tambah'); const [csvTable, setCsvTable] = useState('penjualan'); const [busy, setBusy] = useState(false);

  const onFile = async (file) => {
    if (!file) return; setBusy(true);
    try {
      const XLSX = await import('xlsx');
      const isCsv = /\.csv$/i.test(file.name);
      let res;
      if (isCsv) res = parseCsv(XLSX, await file.text(), csvTable, db.units);
      else res = parseWorkbook(XLSX, XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true }), { existingUnits: db.units });
      setPrev({ ...res, nama: file.name, csv: isCsv });
    } catch (e) { notify(`Gagal membaca berkas: ${e.message}`, 'err'); }
    setBusy(false); if (ref.current) ref.current.value = '';
  };
  const counts = prev ? Object.entries(prev.data).filter(([, v]) => v?.length) : [];
  return (
    <div className="space-y-4">
      {live && <Notice kind="warn" title="Sumber Google Sheets aktif">Data hasil impor manual akan diganti pada sinkronisasi berikutnya. Nonaktifkan sumber di tab Sumber Spreadsheet bila ingin memakai impor berkas.</Notice>}
      <Section title="Impor Data" subtitle="Excel (.xlsx) mengikuti tata letak template (sheet 01–10), atau CSV untuk satu tabel">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm"><span className="mb-0.5 block text-xs font-medium text-navy-600">Tabel tujuan (khusus CSV)</span><select className="input" value={csvTable} onChange={(e) => setCsvTable(e.target.value)}>{TABLE_ORDER.filter((k) => !['lainnya', 'neraca'].includes(k)).map((k) => <option key={k} value={k}>{TABLES[k].label}</option>)}</select></label>
          <input ref={ref} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button className="btn btn-primary" disabled={busy} onClick={() => ref.current?.click()}><Upload className="h-4 w-4" />{busy ? 'Membaca…' : 'Pilih berkas Excel / CSV'}</button>
        </div>
        <p className="mt-2 text-xs text-navy-500">Header kolom harus sama dengan template (mis. “Tanggal”, “Unit Usaha”, “Qty Terjual (pcs)”). Gunakan “Ekspor Excel” di bawah untuk mendapat template terisi.</p>
        {prev && (
          <div className="mt-4 space-y-3 rounded-lg border border-navy-100 p-3">
            <div className="text-sm font-semibold">Pratinjau: {prev.nama}</div>
            <div className="flex flex-wrap gap-2">{counts.map(([k, v]) => <span key={k} className="rounded bg-leaf-50 px-2 py-1 text-xs text-leaf-800">{TABLES[k].label}: <b>{v.length}</b> baris</span>)}{!counts.length && <NA />}</div>
            {prev.warnings.length > 0 && <Notice kind="warn" title={`${prev.warnings.length} peringatan`}><ul className="list-disc pl-4">{prev.warnings.slice(0, 12).map((w, i) => <li key={i}>{w}</li>)}</ul></Notice>}
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-1.5"><input type="radio" checked={mode === 'tambah'} onChange={() => setMode('tambah')} />Tambahkan ke data yang ada</label>
              <label className="flex items-center gap-1.5"><input type="radio" checked={mode === 'ganti'} onChange={() => setMode('ganti')} />Ganti tabel yang ada di berkas</label>
            </div>
            {mode === 'tambah' && <p className="text-xs text-amber-700">Mode tambah tidak menghapus duplikat. Jika berkas yang sama diimpor dua kali, data akan ganda; gunakan mode “ganti” untuk memperbarui.</p>}
            <div className="flex gap-2"><button className="btn btn-primary" disabled={!counts.length} onClick={() => { crud.importData(prev.data, mode, prev.nama); setPrev(null); }}>Terapkan impor</button><button className="btn" onClick={() => setPrev(null)}>Batal</button></div>
          </div>)}
      </Section>
      <Section title="Ekspor Data" subtitle="Hasil ekspor Excel memiliki tata letak yang sama dengan template sehingga dapat diimpor kembali">
        <div className="flex flex-wrap gap-2">
          <ExportButtons />
        </div>
        <p className="mt-2 text-xs text-navy-500">Jika unduhan tidak muncul pada pratinjau Claude (sandbox memblokir unduhan), jalankan aplikasi sebagai website mandiri (lihat README).</p>
      </Section>
    </div>
  );
}

function ExportButtons() {
  const { db, model, notify } = useApp();
  const pdf = () => { const rows = statement(model.m).map((r) => [r.l, r.v == null ? 'DATA BELUM TERSEDIA' : rp(r.v)]); return exportPdf({ title: 'Laporan Laba Rugi (ringkas)', subtitle: `${model.range ? `${model.range.from} s/d ${model.range.to}` : ''}`, columns: ['Pos', 'Nilai'], rows, filename: 'laba-rugi-ringkas' }); };
  return (<>
    <button className="btn" onClick={() => safeRun(() => exportXlsx(templateSheets(db), 'dataset-tempe'), notify)}><FileSpreadsheet className="h-4 w-4" />Ekspor seluruh dataset (Excel)</button>
    <button className="btn" onClick={() => safeRun(pdf, notify)}><FileText className="h-4 w-4" />Ekspor Laba Rugi (PDF)</button>
  </>);
}

/* ---------- Riwayat ---------- */
function HistoryTab() {
  const { audit } = useApp();
  return <Section><DataTable title="Riwayat Perubahan Data" subtitle="Tersimpan di peramban ini (maks. 300 entri). Di Supabase: tabel riwayat_perubahan" exportName="riwayat-perubahan" rows={audit} pageSize={12} empty="Belum ada perubahan data pada sesi ini." columns={[{ key: 'waktu', label: 'Waktu', fmt: (v) => new Date(v).toLocaleString('id-ID') }, { key: 'pengguna', label: 'Peran' }, { key: 'tabel', label: 'Tabel' }, { key: 'aksi', label: 'Aksi' }, { key: 'ringkasan', label: 'Ringkasan' }]} /></Section>;
}

/* ---------- Kualitas ---------- */
function QualityTab() {
  const { db } = useApp();
  const checks = useMemo(() => runChecks(db), [db]);
  const col = { ok: 'bg-leaf-100 text-leaf-800', gagal: 'bg-red-100 text-red-700', peringatan: 'bg-amber-100 text-amber-800' };
  const txt = { ok: 'LULUS', gagal: 'GAGAL', peringatan: 'PERINGATAN' };
  return (
    <Section title="Validasi dan Kualitas Data" subtitle={`${checks.filter((c) => c.level === 'ok').length} lulus · ${checks.filter((c) => c.level === 'gagal').length} gagal · ${checks.filter((c) => c.level === 'peringatan').length} peringatan`}>
      <div className="divide-y divide-navy-100 rounded-lg border border-navy-100">{checks.map((c, i) => (
        <div key={i} className="flex items-start gap-3 px-3 py-2"><span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${col[c.level]}`}>{txt[c.level]}</span><div className="min-w-0 text-sm"><div className="font-medium text-navy-900">{c.nama}</div><div className="text-xs text-navy-500">{c.detail}</div></div></div>))}</div>
    </Section>
  );
}

/* ---------- Hak akses ---------- */
function AccessTab() {
  const { role } = useApp();
  const caps = [['Lihat dashboard konsolidasi & laporan', 'menus'], ['Lihat data seluruh unit', 'all'], ['Impor data', 'import'], ['Tambah/ubah/hapus data', 'edit'], ['Kelola pengguna & pengaturan', 'users']];
  const has = (r, k) => (k === 'menus' ? true : k === 'all' ? r.scope === 'semua unit' : !!r[k]);
  return (
    <div className="space-y-4">
      <Notice kind="info" title="Catatan konsep">Permintaan menyebut “tiga jenis pengguna” tetapi merinci empat peran; keempatnya disiapkan di sini. Peran pada aplikasi ini hanya simulasi tampilan (ganti peran di bilah atas). Penegakan sebenarnya dirancang lewat Supabase Auth + Row Level Security (lihat supabase/schema.sql).</Notice>
      <Section title="Matriks Hak Akses">
        <div className="overflow-x-auto rounded-lg border border-navy-100"><table className="min-w-full"><thead><tr><th className="th">Kemampuan</th>{Object.entries(ROLES).map(([k, r]) => <th key={k} className={`th text-center ${k === role ? '!bg-leaf-100' : ''}`}>{r.label}</th>)}</tr></thead><tbody>
          {caps.map(([l, k]) => <tr key={k}><td className="td">{l}</td>{Object.entries(ROLES).map(([rk, r]) => <td key={rk} className="td text-center">{has(r, k) ? <span className="font-bold text-leaf-600">✓</span> : <span className="text-navy-300">—</span>}</td>)}</tr>)}
        </tbody></table></div>
        <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">{Object.values(ROLES).map((r) => <div key={r.label} className="rounded-lg bg-navy-50 p-3"><b>{r.label}</b><div className="text-xs text-navy-600">{r.desc} Cakupan: {r.scope}.</div></div>)}</div>
      </Section>
    </div>
  );
}

/* ---------- Arsitektur ---------- */
function ArchTab() {
  const map = [['Sales Invoice + Credit Note + diskon', 'penjualan', 'tanggal, pelanggan, produk, qty, harga, retur, diskon, tunai/kredit'], ['Purchase Invoice (bahan baku)', 'pembelian', 'tanggal, bahan, jumlah, harga, supplier'], ['Production Order / pemakaian bahan', 'produksi', 'hasil, gagal, pemakaian & nilai bahan'], ['Jurnal biaya (akun BOP & upah)', 'bop', 'gas, listrik, air, pemeliharaan, penyusutan, TKL'], ['Receipts & Payments (akun kas/bank)', 'kas_harian', 'penerimaan, pengeluaran per rekening'], ['Laporan Neraca & Laba Rugi', 'neraca, laba_rugi_bulanan', 'snapshot per tanggal/periode'], ['Customers & Aged Receivables', 'pelanggan, piutang (tahap lanjut)', 'umur piutang, riwayat pembayaran']];
  return (
    <div className="space-y-4">
      <Section title="Arsitektur Aplikasi" subtitle="Modular: tampilan tidak mengakses sumber data secara langsung">
        <pre className="overflow-x-auto rounded-lg bg-navy-900 p-3 text-[12px] leading-relaxed text-navy-100">{`Halaman (src/pages)  →  store.jsx (state, filter, peran)
        │                       │
        │                lib/calc.js  ← mesin hitung murni (diuji: npm test)
        ▼                       │
Komponen (src/components)       ▼
                        services/dataService.js  ← antarmuka tunggal
                          ├─ localAdapter       (dataset Excel + localStorage)  ← aktif
                          └─ supabaseAdapter    (Supabase + RLS)                ← siap pasang
                                   ▲
                      Manager.io ──┘  (sinkronisasi terjadwal/ETL → tabel Supabase)`}</pre>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-navy-700">
          <li>Skema tabel dan kolom ada di <code>src/data/schemas.js</code>, dipakai bersama oleh impor Excel, formulir CRUD, dan <code>supabase/schema.sql</code>.</li>
          <li>Setiap baris memiliki <code>unit</code> (kode unit) sehingga penambahan unit usaha tidak mengubah kode; konsolidasi menjumlah per unit dan mengeliminasi baris bertanda <i>Antarunit</i>.</li>
          <li>Beralih ke Supabase: ganti satu baris di <code>dataService.js</code> dan buat client (lihat <code>README.md</code>).</li>
        </ul>
      </Section>
      <Section title="Pemetaan Manager.io → Tabel Aplikasi (rencana)" subtitle="Nama objek disesuaikan dengan versi/konfigurasi Manager.io Anda">
        <div className="overflow-x-auto rounded-lg border border-navy-100"><table className="min-w-full"><thead><tr><th className="th">Objek Manager.io</th><th className="th">Tabel</th><th className="th">Isi utama</th></tr></thead><tbody>{map.map((r) => <tr key={r[0]}>{r.map((c) => <td key={c} className="td whitespace-normal">{c}</td>)}</tr>)}</tbody></table></div>
      </Section>
    </div>
  );
}

/* ---------- Pengaturan ---------- */
function SettingsTab() {
  const { settings, setSettings, crud, perms, meta } = useApp();
  const [ask, node] = useConfirm();
  return (
    <div className="space-y-4">
      <Section title="Pengaturan Perhitungan">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={settings.prorate} onChange={(e) => setSettings({ prorate: e.target.checked })} />
          <span><b>Alokasikan beban bulanan secara proporsional per hari (estimasi)</b><br /><span className="text-xs text-navy-500">Beban operasional, pendapatan lain, dan target hanya ada per bulan. Default nonaktif: untuk rentang sebagian bulan, laba operasional/bersih ditampilkan DATA BELUM TERSEDIA agar tidak ada angka karangan. Aktifkan hanya bila estimasi proporsional dapat diterima.</span></span></label>
      </Section>
      <Section title="Sumber Data">
        <p className="text-sm text-navy-700">Sumber saat ini: <b>{meta?.sumber}</b> · status: <b>{meta?.simulasi ? 'DATA SIMULASI' : 'data nyata'}</b>. Perubahan disimpan di peramban ini (localStorage).</p>
        {perms.edit && <div className="mt-3"><button className="btn btn-danger" onClick={() => ask('Kembalikan seluruh data ke dataset simulasi awal? Perubahan dan riwayat di peramban ini akan hilang.', () => crud.reset())}><Icon name="RotateCcw" />Reset ke dataset awal</button></div>}
      </Section>
      <Section title="Definisi dan Rumus">
        <dl className="grid gap-2 text-sm md:grid-cols-2">{[
          ['Omzet', 'Σ penjualan bruto (qty × harga) berdasarkan tanggal transaksi, tunai maupun kredit.'], ['Penjualan Bersih', 'Omzet − retur − diskon.'],
          ['HPP Produksi', 'Bahan baku terpakai (bukan pembelian) + tenaga kerja langsung + BOP.'], ['HPP Penjualan', 'HPP per pcs produksi × pcs terjual (estimasi rata-rata).'],
          ['BOP', 'Gas/LPG + listrik + air + pemeliharaan + penyusutan. Tenaga kerja langsung tidak termasuk.'], ['Laba Kotor', 'Penjualan bersih − HPP penjualan.'],
          ['Laba Operasional', 'Laba kotor − beban operasional (hanya tersedia bulanan).'], ['Laba Bersih', 'Laba sebelum pajak − pajak. Pajak belum tersedia di sumber, sehingga = laba sebelum pajak.'],
          ['Margin (GPM/OPM/NPM)', 'Laba terkait ÷ penjualan bersih.'], ['HPP% dan BOP% terhadap omzet', 'Nilai ÷ omzet (bruto).'],
          ['Pertumbuhan', 'Dibanding periode pembanding sama panjang tepat sebelumnya; DATA BELUM TERSEDIA bila tidak ada data.'], ['Neraca', 'Posisi per tanggal; diperiksa Aset = Kewajiban + Ekuitas.'],
        ].map(([k, v]) => <div key={k} className="rounded-lg bg-navy-50 p-2.5"><dt className="font-semibold">{k}</dt><dd className="text-xs text-navy-600">{v}</dd></div>)}</dl>
      </Section>
      {node}
    </div>
  );
}

/* ---------- Sumber Spreadsheet (Google Sheets) ---------- */
function SourcesTab() {
  const { sources, setSources, sync, syncNow, notify } = useApp();
  const [json, setJson] = useState('');
  const items = sources.items;
  const upd = (id, p) => setSources({ items: items.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const add = () => setSources({ items: [...items, { id: `s${Date.now().toString(36)}`, nama: `Spreadsheet ${items.length + 1}`, url: '', aktif: true, simulasi: true }] });
  const del = (id) => setSources({ items: items.filter((x) => x.id !== id) });
  const rep = (id) => sync.reports.find((r) => r.id === id);
  const cfg = () => JSON.stringify({ autoRefreshMenit: sources.auto || 0, sources: items.filter((x) => x.url).map(({ id, nama, url, simulasi }) => ({ id, nama, url, simulasi })) }, null, 2);
  const copy = async () => { const t = cfg(); setJson(t); try { await navigator.clipboard.writeText(t); notify('config.json disalin'); } catch { notify('Salin manual dari kotak di bawah', 'err'); } };
  return (
    <div className="space-y-4">
      <Notice kind="info" title="Cara menghubungkan Google Sheets">
        <ol className="list-decimal space-y-0.5 pl-4">
          <li>Gunakan satu spreadsheet per unit usaha (atau satu untuk semua). Tab dan kolom harus sama dengan template: <code>01_Master_Unit</code>, <code>02_Penjualan_Harian</code>, <code>03_Pembelian</code>, <code>04_Produksi_Harian</code>, <code>05_BOP_Harian</code>, <code>06_Kas_Harian</code>, <code>08_Laba_Rugi_Bulanan</code>, <code>09_Neraca_Simulasi</code>, <code>10_Target</code> (tab 01 dan 02 wajib). Baris 1 = nama kolom.</li>
          <li>Di Google Sheets: Bagikan → Akses umum → <b>Siapa saja yang memiliki link</b> → <b>Pelihat</b>. Salin tautannya ke kolom di bawah.</li>
          <li>Tekan <b>Sinkronkan sekarang</b>. Untuk tanggal gunakan format sel Tanggal (atau teks 2026-01-31).</li>
        </ol>
      </Notice>
      <Notice kind="warn" title="Keamanan data">Spreadsheet yang “siapa saja dengan link” dapat dibaca siapa pun yang mengetahui tautannya, dan website yang dipublikasikan menampilkan datanya kepada siapa pun yang membukanya. Peran di aplikasi ini hanya simulasi. Untuk data keuangan nyata, lindungi situs (mis. password Netlify/Cloudflare Access) atau lanjutkan ke tahap Supabase Auth.</Notice>
      <Section title="Daftar Spreadsheet" subtitle={sync.last ? `Terakhir sinkron: ${new Date(sync.last).toLocaleString('id-ID')}` : 'Belum pernah sinkron'} actions={<>
        <button className="btn" onClick={add}><Plus className="h-4 w-4" />Tambah spreadsheet</button>
        <button className="btn btn-primary" disabled={sync.status === 'loading' || !items.some((x) => x.aktif && x.url)} onClick={() => syncNow()}><RefreshCw className={`h-4 w-4 ${sync.status === 'loading' ? 'animate-spin' : ''}`} />{sync.status === 'loading' ? 'Menyinkronkan…' : 'Sinkronkan sekarang'}</button></>}>
        {!items.length && <p className="text-sm text-navy-500">Belum ada spreadsheet. Dashboard memakai dataset simulasi bawaan.</p>}
        <div className="space-y-3">{items.map((x) => { const r = rep(x.id); const ex = x.url ? extractSheetId(x.url) : null; return (
          <div key={x.id} className="rounded-lg border border-navy-100 p-3">
            <div className="grid gap-2 md:grid-cols-[1fr_2fr_auto]">
              <input className="input" placeholder="Nama (mis. TAZ Bandung)" value={x.nama} onChange={(e) => upd(x.id, { nama: e.target.value })} />
              <input className="input" placeholder="https://docs.google.com/spreadsheets/d/…/edit" value={x.url} onChange={(e) => upd(x.id, { url: e.target.value.trim() })} />
              <button className="btn !text-red-600" onClick={() => del(x.id)} title="Hapus"><Trash2 className="h-4 w-4" /></button>
            </div>
            {ex?.error && <p className="mt-1 text-xs text-red-600">{ex.error}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={x.aktif} onChange={(e) => upd(x.id, { aktif: e.target.checked })} />Aktif</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={x.simulasi !== false} onChange={(e) => upd(x.id, { simulasi: e.target.checked })} />Tandai sebagai DATA SIMULASI</label>
            </div>
            {r && (r.ok ? <div className="mt-2 text-xs text-leaf-800">✓ Berhasil: {Object.entries(r.counts).filter(([, n]) => n).map(([k, n]) => `${TABLES[k].label} ${n}`).join(' · ')}{r.warnings.length > 0 && <ul className="mt-1 list-disc pl-4 text-amber-800">{r.warnings.slice(0, 6).map((w, i) => <li key={i}>{w}</li>)}</ul>}</div> : <div className="mt-2 text-xs text-red-600">✗ {r.error}</div>)}
          </div>); })}</div>
        {sync.status === 'error' && <div className="mt-3"><Notice kind="err" title="Sinkronisasi gagal; data sebelumnya dipertahankan">{sync.error}{/diblokir|Failed to fetch/.test(sync.error || '') && ' Pratinjau Claude memblokir koneksi ke Google Sheets; fitur ini berjalan di website yang dipublikasikan sendiri.'}</Notice></div>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span>Sinkron otomatis:</span>
          <select className="input !w-auto" value={sources.auto || 0} onChange={(e) => setSources({ auto: Number(e.target.value) })}><option value={0}>Manual (saat dibuka & tombol)</option><option value={5}>Tiap 5 menit</option><option value={15}>Tiap 15 menit</option><option value={60}>Tiap 60 menit</option></select></div>
        <p className="mt-2 text-xs text-navy-500">Sinkronisasi menggantikan seluruh data dengan isi spreadsheet; bila ada satu spreadsheet gagal, data sebelumnya dipertahankan. Pengaturan ini tersimpan di peramban Anda saja.</p>
      </Section>
      <Section title="Terapkan untuk Semua Pengunjung (saat publikasi)" subtitle="Letakkan di public/config.json sebelum build agar website yang dipublikasikan otomatis terhubung">
        <button className="btn" onClick={copy}>Salin config.json</button>
        {json && <textarea readOnly className="input mt-2 h-40 font-mono text-xs" value={json} />}
      </Section>
    </div>
  );
}
