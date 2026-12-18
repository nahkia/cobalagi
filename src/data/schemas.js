// Skema tabel: satu sumber kebenaran untuk Excel (header), formulir CRUD, dan kolom database Supabase.
// k = nama field internal, h = header di Excel, t = tipe, ro = dihitung otomatis (read-only di formulir)
const num = (v) => Number(v) || 0;

export const TABLES = {
  units: {
    label: 'Master Unit', sheet: '01_Master_Unit', pg: 'unit_usaha',
    fields: [
      { k: 'kode', h: 'Kode Unit', t: 'text', req: true },
      { k: 'nama', h: 'Nama Unit Usaha', t: 'text', req: true },
      { k: 'wilayah', h: 'Wilayah', t: 'text' },
      { k: 'klaster', h: 'Klaster', t: 'text' },
      { k: 'manager', h: 'Manager', t: 'text' },
      { k: 'status', h: 'Status', t: 'select', opts: ['Aktif', 'Nonaktif'] },
    ],
  },
  penjualan: {
    label: 'Penjualan Harian', sheet: '02_Penjualan_Harian', pg: 'penjualan',
    fields: [
      { k: 'tanggal', h: 'Tanggal', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'noTrx', h: 'No. Transaksi', t: 'text' },
      { k: 'produk', h: 'Produk', t: 'text', req: true },
      { k: 'qty', h: 'Qty Terjual (pcs)', t: 'number' },
      { k: 'harga', h: 'Harga Jual (Rp/pcs)', t: 'number' },
      { k: 'bruto', h: 'Penjualan Bruto (Rp)', t: 'number', ro: true },
      { k: 'returQty', h: 'Retur (pcs)', t: 'number' },
      { k: 'returNilai', h: 'Nilai Retur (Rp)', t: 'number', ro: true },
      { k: 'diskon', h: 'Diskon (Rp)', t: 'number' },
      { k: 'bersih', h: 'Penjualan Bersih (Rp)', t: 'number', ro: true },
      { k: 'jenis', h: 'Jenis Penjualan', t: 'select', opts: ['Tunai', 'Kredit'] },
      { k: 'antarunit', h: 'Antarunit (Ya/Tidak)', t: 'select', opts: ['Tidak', 'Ya'], optional: true },
    ],
    compute: (r) => {
      const bruto = num(r.qty) * num(r.harga);
      const returNilai = num(r.returQty) * num(r.harga);
      return { ...r, bruto, returNilai, bersih: bruto - returNilai - num(r.diskon) };
    },
  },
  pembelian: {
    label: 'Pembelian Bahan', sheet: '03_Pembelian', pg: 'pembelian',
    fields: [
      { k: 'tanggal', h: 'Tanggal', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'bahan', h: 'Nama Bahan', t: 'text', req: true },
      { k: 'jumlah', h: 'Jumlah', t: 'number' },
      { k: 'satuan', h: 'Satuan', t: 'text' },
      { k: 'harga', h: 'Harga Satuan (Rp)', t: 'number' },
      { k: 'total', h: 'Total Pembelian (Rp)', t: 'number', ro: true },
      { k: 'supplier', h: 'Supplier', t: 'text' },
    ],
    compute: (r) => ({ ...r, total: num(r.jumlah) * num(r.harga) }),
  },
  produksi: {
    label: 'Produksi Harian', sheet: '04_Produksi_Harian', pg: 'produksi',
    fields: [
      { k: 'tanggal', h: 'Tanggal', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'produk', h: 'Jenis Produk', t: 'text' },
      { k: 'jumlah', h: 'Jumlah Produksi (pcs)', t: 'number' },
      { k: 'kedelaiKg', h: 'Pemakaian Kedelai (kg)', t: 'number' },
      { k: 'kedelaiRp', h: 'Nilai Kedelai Terpakai (Rp)', t: 'number' },
      { k: 'ragiKg', h: 'Pemakaian Ragi (kg)', t: 'number' },
      { k: 'ragiRp', h: 'Nilai Ragi Terpakai (Rp)', t: 'number' },
      { k: 'plastikPcs', h: 'Pemakaian Plastik (pcs)', t: 'number' },
      { k: 'plastikRp', h: 'Nilai Plastik Terpakai (Rp)', t: 'number' },
      { k: 'gagal', h: 'Produk Gagal (pcs)', t: 'number' },
      { k: 'layak', h: 'Produk Layak (pcs)', t: 'number', ro: true },
    ],
    compute: (r) => ({ ...r, layak: num(r.jumlah) - num(r.gagal) }),
  },
  bop: {
    label: 'BOP & Tenaga Kerja Harian', sheet: '05_BOP_Harian', pg: 'bop',
    fields: [
      { k: 'tanggal', h: 'Tanggal', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'gas', h: 'Gas/LPG (Rp)', t: 'number' },
      { k: 'listrik', h: 'Listrik (Rp)', t: 'number' },
      { k: 'air', h: 'Air (Rp)', t: 'number' },
      { k: 'pemeliharaan', h: 'Pemeliharaan (Rp)', t: 'number' },
      { k: 'penyusutan', h: 'Penyusutan (Rp)', t: 'number' },
      { k: 'tkl', h: 'Tenaga Kerja Langsung (Rp)', t: 'number' },
      { k: 'total', h: 'Total Biaya Produksi Harian (Rp)', t: 'number', ro: true },
    ],
    compute: (r) => ({ ...r, total: ['gas', 'listrik', 'air', 'pemeliharaan', 'penyusutan', 'tkl'].reduce((s, k) => s + num(r[k]), 0) }),
  },
  kas: {
    label: 'Kas Harian', sheet: '06_Kas_Harian', pg: 'kas_harian',
    fields: [
      { k: 'tanggal', h: 'Tanggal', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'masuk', h: 'Penerimaan Kas (Rp)', t: 'number' },
      { k: 'keluar', h: 'Pengeluaran Kas (Rp)', t: 'number' },
      { k: 'ket', h: 'Keterangan', t: 'text' },
    ],
  },
  lainnya: {
    label: 'Beban Operasional & Lain-lain (bulanan)', sheet: '08_Laba_Rugi_Bulanan', pg: 'laba_rugi_bulanan',
    fields: [
      { k: 'periode', h: 'Periode', t: 'text', req: true, hint: 'Format YYYY-MM, contoh 2026-01' },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'bebanOperasional', h: 'Beban Operasional (Rp)', t: 'number' },
      { k: 'pendapatanLain', h: 'Pendapatan Lain-lain (Rp)', t: 'number' },
      { k: 'bebanLain', h: 'Beban Lain-lain (Rp)', t: 'number', optional: true },
      { k: 'bebanPajak', h: 'Beban Pajak (Rp)', t: 'number', optional: true },
    ],
  },
  neraca: {
    label: 'Neraca (snapshot)', sheet: '09_Neraca_Simulasi', pg: 'neraca',
    fields: [
      { k: 'tanggal', h: 'Tanggal Neraca', t: 'date', req: true },
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'kas', h: 'Kas dan Setara Kas (Rp)', t: 'number' },
      { k: 'piutang', h: 'Piutang Usaha (Rp)', t: 'number' },
      { k: 'persediaan', h: 'Persediaan (Rp)', t: 'number' },
      { k: 'asetTetap', h: 'Aset Tetap Bersih (Rp)', t: 'number' },
      { k: 'utangUsaha', h: 'Utang Usaha (Rp)', t: 'number' },
      { k: 'pinjaman', h: 'Pinjaman (Rp)', t: 'number' },
      { k: 'ekuitasLain', h: 'Ekuitas Lainnya (Rp)', t: 'number' },
      { k: 'labaBerjalan', h: 'Laba Bersih Periode Berjalan (Rp)', t: 'number' },
    ],
  },
  target: {
    label: 'Target', sheet: '10_Target', pg: 'target',
    fields: [
      { k: 'unit', h: 'Unit Usaha', t: 'unit', req: true },
      { k: 'periode', h: 'Periode', t: 'text', req: true, hint: 'Format YYYY-MM' },
      { k: 'omzet', h: 'Target Omzet (Rp)', t: 'number' },
      { k: 'laba', h: 'Target Laba Bersih (Rp)', t: 'number' },
      { k: 'hppPct', h: 'Target HPP terhadap Omzet', t: 'number' },
      { k: 'bopPct', h: 'Target BOP terhadap Omzet', t: 'number' },
    ],
  },
};

export const TABLE_ORDER = ['units', 'penjualan', 'pembelian', 'produksi', 'bop', 'kas', 'lainnya', 'neraca', 'target'];
export const label = (f) => f.l || f.h;
