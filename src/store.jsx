import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildModel, defaultFilters } from './lib/calc.js';
import { dataService } from './services/dataService.js';
import { TABLES } from './data/schemas.js';
import { newId } from './lib/excelImport.js';
import { ROLES } from './lib/roles.js';
import { syncAll } from './lib/gsheets.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const SETTINGS_KEY = 'tempe-dash-settings-v1';
const SRC_KEY = 'tempe-dash-sources-v1';
const loadSources = () => { try { const v = JSON.parse(localStorage.getItem(SRC_KEY)); if (v && Array.isArray(v.items)) return { custom: true, auto: 0, ...v }; } catch { /* abaikan */ } return { custom: false, items: [], auto: 0 }; };
const loadSettings = () => { try { return { prorate: false, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) }; } catch { return { prorate: false }; } };

export function AppProvider({ children }) {
  const [db, setDbRaw] = useState(() => dataService.loadSync());
  const [audit, setAudit] = useState(() => dataService.loadAuditSync());
  const [filters, setFilters] = useState(defaultFilters);
  const [role, setRole] = useState('admin');
  const [managerUnit, setManagerUnit] = useState(null);
  const [settings, setSettingsRaw] = useState(loadSettings);
  const [toast, setToast] = useState(null);
  const [sources, setSourcesRaw] = useState(loadSources);
  const [sync, setSync] = useState({ status: 'idle', last: (() => { try { return localStorage.getItem('tempe-dash-lastsync'); } catch { return null; } })(), reports: [], error: null });
  const [filterOpen, setFilterOpen] = useState(false);

  const notify = useCallback((msg, kind = 'ok') => { setToast({ msg, kind, t: Date.now() }); }, []);
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(null), 4200); return () => clearTimeout(id); }, [toast]);

  const setSettings = (p) => setSettingsRaw((s) => { const n = { ...s, ...p }; try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(n)); } catch { /* abaikan */ } return n; });

  const commit = useCallback((next, entry) => {
    setDbRaw(next); dataService.persist(next);
    if (entry) {
      const e = { id: newId('a'), waktu: new Date().toISOString(), pengguna: ROLES[role].label, ...entry };
      setAudit((a) => { const n = [e, ...a]; dataService.persistAudit(n); return n; });
    }
  }, [role]);

  const setSources = (p) => setSourcesRaw((c) => { const n = { ...c, ...p, custom: true }; try { localStorage.setItem(SRC_KEY, JSON.stringify(n)); } catch { /* abaikan */ } return n; });
  const live = sources.items.some((x) => x.aktif);

  const syncNow = useCallback(async (items = sources.items, quiet = false) => {
    if (!items.some((x) => x.aktif)) return;
    setSync((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const XLSX = await import('xlsx');
      const res = await syncAll(XLSX, items);
      const last = new Date().toISOString();
      if (res.ok) {
        const next = { meta: { simulasi: res.simulasi, sumber: `Google Sheets (${items.filter((x) => x.aktif).length} spreadsheet)`, sinkron: last }, ...res.data };
        setDbRaw(next); dataService.persist(next);
        try { localStorage.setItem('tempe-dash-lastsync', last); } catch { /* abaikan */ }
        setSync({ status: 'ok', last, reports: res.reports, error: null });
        if (!quiet) notify('Sinkronisasi berhasil');
      } else {
        const err = res.reports.filter((r) => !r.ok).map((r) => `${r.nama}: ${r.error}`).join(' | ');
        setSync((s) => ({ ...s, status: 'error', reports: res.reports, error: err }));
        if (!quiet) notify('Sinkronisasi gagal; data sebelumnya dipertahankan', 'err');
      }
    } catch (e) { setSync((s) => ({ ...s, status: 'error', error: e.message })); if (!quiet) notify(`Sinkronisasi gagal: ${e.message}`, 'err'); }
  }, [sources.items, notify]);

  // Muat config.json (disertakan saat deploy) bila pengguna belum mengatur sumber sendiri, lalu sinkron otomatis
  useEffect(() => {
    let off = false;
    (async () => {
      let items = sources.items; let auto = sources.auto;
      if (!sources.custom) {
        try { const r = await fetch('./config.json', { cache: 'no-store' }); if (r.ok) { const c = await r.json(); if (Array.isArray(c.sources) && c.sources.length) { items = c.sources.map((x, i) => ({ id: x.id || `cfg${i}`, aktif: true, simulasi: true, ...x })); auto = c.autoRefreshMenit || 0; if (!off) setSourcesRaw({ custom: false, items, auto }); } } } catch { /* tidak ada config */ }
      }
      if (!off && items.some((x) => x.aktif)) syncNow(items, true);
    })();
    return () => { off = true; };
  }, []);
  useEffect(() => { if (!live || !sources.auto) return undefined; const id = setInterval(() => syncNow(sources.items, true), sources.auto * 60000); return () => clearInterval(id); }, [live, sources.auto, sources.items, syncNow]);

  const ro = (r) => ROLES[r];
  const can = (what) => !!ro(role)[what];

  const unitName = (kode) => db.units.find((u) => u.kode === kode)?.nama || kode;

  const crud = {
    add(table, row) {
      const def = TABLES[table]; const r = { id: newId(table[0]), ...(def.compute ? def.compute(row) : row) };
      commit({ ...db, [table]: [...db[table], r] }, { tabel: def.label, aksi: 'Tambah', ringkasan: summarize(table, r, unitName) });
      notify('Data ditambahkan');
    },
    update(table, id, row) {
      const def = TABLES[table]; const old = db[table].find((x) => x.id === id);
      const r = { ...old, ...(def.compute ? def.compute({ ...old, ...row }) : row) };
      commit({ ...db, [table]: db[table].map((x) => (x.id === id ? r : x)) }, { tabel: def.label, aksi: 'Ubah', ringkasan: `${summarize(table, r, unitName)} (sebelum: ${summarize(table, old, unitName)})` });
      notify('Perubahan disimpan');
    },
    remove(table, id) {
      const def = TABLES[table]; const old = db[table].find((x) => x.id === id);
      commit({ ...db, [table]: db[table].filter((x) => x.id !== id) }, { tabel: def.label, aksi: 'Hapus', ringkasan: summarize(table, old, unitName) });
      notify('Data dihapus');
    },
    importData(data, mode, sumber) {
      const next = { ...db, meta: { ...db.meta } };
      const keys = Object.keys(data);
      keys.forEach((k) => {
        if (!data[k]?.length) return;
        if (mode === 'ganti') next[k] = data[k];
        else if (k === 'units') { const have = new Set(db.units.map((u) => u.kode)); next.units = [...db.units, ...data.units.filter((u) => !have.has(u.kode))]; }
        else next[k] = [...db[k], ...data[k]];
      });
      if (mode === 'ganti') next.meta = { ...next.meta, sumber };
      const ringkas = keys.filter((k) => data[k]?.length).map((k) => `${TABLES[k].label}: ${data[k].length}`).join(', ');
      commit(next, { tabel: 'Impor', aksi: mode === 'ganti' ? 'Ganti seluruh data' : 'Tambah data', ringkasan: `${sumber} — ${ringkas}` });
      notify('Impor berhasil diterapkan');
    },
    reset() { dataService.reset(); const fresh = dataService.loadSync(); setDbRaw(fresh); setAudit([]); notify('Dataset dikembalikan ke data simulasi awal'); },
  };

  const scopeUnit = role === 'manager' ? (managerUnit || db.units[0]?.kode) : null;
  const effFilters = scopeUnit ? { ...filters, unit: scopeUnit } : filters;
  const model = useMemo(() => buildModel(db, effFilters, settings, scopeUnit), [db, effFilters, settings, scopeUnit]);

  const options = useMemo(() => {
    const years = [...new Set(db.penjualan.map((r) => r.tanggal.slice(0, 4)))].sort();
    const visible = db.units.filter((u) => !scopeUnit || u.kode === scopeUnit);
    return {
      years,
      wilayah: [...new Set(visible.map((u) => u.wilayah).filter(Boolean))],
      klaster: [...new Set(visible.map((u) => u.klaster).filter(Boolean))],
      units: visible,
    };
  }, [db, scopeUnit]);

  const value = { db, audit, filters: effFilters, setFilters, resetFilters: () => setFilters(defaultFilters), role, setRole, managerUnit: scopeUnit, setManagerUnit, scopeUnit, settings, setSettings, model, options, crud, can, perms: ro(role), sources, setSources, sync, syncNow, live, notify, toast, unitName, filterOpen, setFilterOpen, meta: db.meta };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function summarize(table, r, unitName) {
  if (!r) return '-';
  const u = r.unit ? unitName(r.unit) : '';
  switch (table) {
    case 'penjualan': return `${r.tanggal} ${u} ${r.noTrx || ''} ${r.produk} qty ${r.qty} bersih Rp${Math.round(r.bersih)}`;
    case 'pembelian': return `${r.tanggal} ${u} ${r.bahan} total Rp${Math.round(r.total)}`;
    case 'produksi': return `${r.tanggal} ${u} produksi ${r.jumlah} pcs`;
    case 'bop': return `${r.tanggal} ${u} total Rp${Math.round(r.total)}`;
    case 'kas': return `${r.tanggal} ${u} masuk Rp${Math.round(r.masuk)} keluar Rp${Math.round(r.keluar)}`;
    case 'units': return `${r.kode} ${r.nama}`;
    default: return `${u} ${r.periode || r.tanggal || ''}`;
  }
}
