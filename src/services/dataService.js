// Lapisan akses data. Aplikasi hanya berbicara dengan antarmuka ini, sehingga sumber data dapat
// diganti (dataset dummy lokal -> Supabase -> sinkronisasi Manager.io) tanpa mengubah komponen UI.
//
// Antarmuka adapter:
//   load()                      -> Promise<db>            (units, penjualan, pembelian, produksi, bop, kas, lainnya, neraca, target)
//   insert(table, row)          -> Promise<row>
//   update(table, id, patch)    -> Promise<row>
//   remove(table, id)           -> Promise<void>
//   replaceAll(db)              -> Promise<void>
//   logAudit(entry)             -> Promise<void>
import dataset from '../data/dataset.json';

const LS_DB = 'tempe-dash-db-v1';
const LS_AUDIT = 'tempe-dash-audit-v1';
const read = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan tidak tersedia */ } };

export const initialDb = () => ({ ...structuredClone(dataset), meta: { ...dataset.meta } });

// Adapter lokal (tahap awal): dataset dari Excel + perubahan disimpan di localStorage peramban.
export const localAdapter = {
  name: 'Lokal (data simulasi)',
  loadSync() { return read(LS_DB) || initialDb(); },
  persist(db) { write(LS_DB, db); },
  loadAuditSync() { return read(LS_AUDIT) || []; },
  persistAudit(a) { write(LS_AUDIT, a.slice(0, 300)); },
  reset() { try { localStorage.removeItem(LS_DB); localStorage.removeItem(LS_AUDIT); } catch { /* abaikan */ } },
};

// Adapter aktif. Untuk Supabase: lihat src/services/supabaseAdapter.js dan docs/INTEGRASI.md
export const dataService = localAdapter;
