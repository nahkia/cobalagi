// KERANGKA integrasi Supabase (belum aktif). Cara pakai:
//   1) npm i @supabase/supabase-js dan jalankan supabase/schema.sql di proyek Supabase Anda
//   2) buat client:  import { createClient } from '@supabase/supabase-js';
//                    const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
//   3) export const dataService = createSupabaseAdapter(client);  (di dataService.js)
// Nama tabel/kolom mengikuti src/data/schemas.js (pg = nama tabel Postgres, k = camelCase -> snake_case).
import { TABLES, TABLE_ORDER } from '../data/schemas.js';

const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const toDb = (row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'referensi').map(([k, v]) => [snake(k), v]));
const fromDb = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v]));

export function createSupabaseAdapter(client) {
  return {
    name: 'Supabase',
    async load() {
      const db = { meta: { simulasi: false, sumber: 'Supabase' } };
      for (const t of TABLE_ORDER) {
        const { data, error } = await client.from(TABLES[t].pg).select('*').limit(50000);
        if (error) throw error;
        db[t] = data.map(fromDb);
      }
      return db; // RLS di Supabase otomatis membatasi baris sesuai peran/unit pengguna
    },
    async insert(table, row) { const { data, error } = await client.from(TABLES[table].pg).insert(toDb(row)).select().single(); if (error) throw error; return fromDb(data); },
    async update(table, id, patch) { const { data, error } = await client.from(TABLES[table].pg).update(toDb(patch)).eq('id', id).select().single(); if (error) throw error; return fromDb(data); },
    async remove(table, id) { const { error } = await client.from(TABLES[table].pg).delete().eq('id', id); if (error) throw error; },
    async logAudit(entry) { await client.from('riwayat_perubahan').insert(toDb(entry)); },
  };
}
