import React, { useEffect, useState } from 'react';
import { Menu, X, SlidersHorizontal, RotateCcw, ShieldCheck, Lock, RefreshCw } from 'lucide-react';
import { useApp } from '../store.jsx';
import { MENU, ROLES } from '../lib/roles.js';
import { MONTHS } from '../lib/calc.js';
import { Icon, SimTag } from './ui.jsx';
import { tgl } from '../lib/format.js';

export function Sidebar({ page, go, open, setOpen }) {
  const { perms } = useApp();
  const items = MENU.filter((m) => perms.menus.includes(m.id));
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-navy-100 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-leaf-500 text-white"><Icon name="Leaf" className="h-5 w-5" /></div>
            <div className="leading-tight"><div className="text-sm font-bold text-white">Tempe Finance</div><div className="text-[11px] text-navy-300">Dashboard Keuangan</div></div>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          {items.map((m, i) => (
            <button key={m.id} onClick={() => { go(m.id); setOpen(false); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${page === m.id ? 'bg-leaf-600 font-semibold text-white' : 'text-navy-200 hover:bg-white/10'}`}>
              <Icon name={m.icon} className="h-4 w-4 shrink-0" /><span className="truncate">{MENU.indexOf(m) + 1}. {m.label}</span>
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3 text-[11px] text-navy-300">Periode data: Januari 2026<br />Satuan: Rupiah (Rp), pcs, kg</div>
      </aside>
    </>
  );
}

export function Topbar({ onMenu }) {
  const { role, setRole, perms, options, managerUnit, setManagerUnit, setFilterOpen, filterOpen, live, sync, syncNow } = useApp();
  return (
    <header className="no-print sticky top-0 z-20 border-b border-navy-100 bg-white/95 backdrop-blur">
      <div className="flex items-center gap-2 px-3 py-2 sm:px-5">
        <button className="rounded-lg p-1.5 text-navy-700 hover:bg-navy-50 lg:hidden" onClick={onMenu} aria-label="Buka menu"><Menu className="h-5 w-5" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-2"><SimTag /><span className="hidden truncate text-xs text-navy-500 md:inline">Angka pada tampilan ini adalah data dummy untuk prototipe, bukan laporan resmi.</span></div>
        {live && <button className={`btn !px-2 ${sync.status === 'error' ? '!border-red-300 !text-red-600' : ''}`} onClick={() => syncNow()} title={sync.status === 'error' ? `Gagal: ${sync.error}` : sync.last ? `Terakhir sinkron ${new Date(sync.last).toLocaleString('id-ID')}` : 'Belum sinkron'}><RefreshCw className={`h-4 w-4 ${sync.status === 'loading' ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">{sync.status === 'loading' ? 'Menyinkronkan…' : sync.status === 'error' ? 'Gagal sinkron' : 'Sinkron'}</span></button>}
        <button className="btn lg:hidden" onClick={() => setFilterOpen(!filterOpen)}><SlidersHorizontal className="h-4 w-4" />Filter</button>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="hidden h-4 w-4 text-leaf-600 sm:block" />
          <select aria-label="Simulasi peran" className="input !w-auto max-w-[9.5rem] !py-1 text-xs sm:max-w-none sm:text-sm" value={role} onChange={(e) => setRole(e.target.value)} title="Simulasi hak akses (konsep). Penegakan sebenarnya memakai Supabase Auth + RLS.">
            {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
          </select>
          {role === 'manager' && options.units.length > 1 && <select className="input !w-auto !py-1 text-xs" value={managerUnit || ''} onChange={(e) => setManagerUnit(e.target.value)}>{options.units.map((u) => <option key={u.kode} value={u.kode}>{u.nama}</option>)}</select>}
        </div>
      </div>
    </header>
  );
}

export function FilterBar() {
  const { filters, setFilters, resetFilters, options, scopeUnit, filterOpen, model } = useApp();
  const set = (k, v) => setFilters({ ...filters, [k]: v });
  const sel = 'input !py-1 text-xs sm:text-sm';
  const L = ({ t, children }) => <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-navy-500">{t}</span>{children}</label>;
  return (
    <div className={`no-print border-b border-navy-100 bg-white px-3 py-2 sm:px-5 ${filterOpen ? 'block' : 'hidden'} lg:block`}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-9">
        <L t="Tahun"><select className={sel} value={filters.tahun} onChange={(e) => set('tahun', e.target.value)}><option value="all">Semua</option>{options.years.map((y) => <option key={y}>{y}</option>)}</select></L>
        <L t="Bulan"><select className={sel} value={filters.bulan} onChange={(e) => set('bulan', e.target.value)}><option value="all">Semua</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select></L>
        <L t="Minggu"><select className={sel} value={filters.minggu} onChange={(e) => set('minggu', e.target.value)}><option value="all">Semua</option><option value="1">Minggu 1 (tgl 1–7)</option><option value="2">Minggu 2 (8–14)</option><option value="3">Minggu 3 (15–21)</option><option value="4">Minggu 4 (22–28)</option><option value="5">Minggu 5 (29–31)</option></select></L>
        <L t="Dari tanggal"><input type="date" className={sel} value={filters.from} onChange={(e) => set('from', e.target.value)} /></L>
        <L t="Sampai tanggal"><input type="date" className={sel} value={filters.to} onChange={(e) => set('to', e.target.value)} /></L>
        <L t="Wilayah"><select className={sel} value={filters.wilayah} onChange={(e) => set('wilayah', e.target.value)}><option value="all">Semua</option>{options.wilayah.map((w) => <option key={w}>{w}</option>)}</select></L>
        <L t="Klaster"><select className={sel} value={filters.klaster} onChange={(e) => set('klaster', e.target.value)}><option value="all">Semua</option>{options.klaster.map((w) => <option key={w}>{w}</option>)}</select></L>
        <L t="Unit usaha"><div className="relative"><select disabled={!!scopeUnit} className={sel} value={filters.unit} onChange={(e) => set('unit', e.target.value)}>{!scopeUnit && <option value="all">Semua (konsolidasi)</option>}{options.units.map((u) => <option key={u.kode} value={u.kode}>{u.nama}</option>)}</select>{scopeUnit && <Lock className="pointer-events-none absolute right-6 top-2 h-3.5 w-3.5 text-navy-400" />}</div></L>
        <div className="flex items-end"><button className="btn w-full justify-center !py-1" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" />Atur ulang</button></div>
      </div>
      <div className="mt-1.5 text-[11px] text-navy-500">
        Menampilkan {model.kodes.length} unit · {model.range ? `${tgl(model.range.from)} s/d ${tgl(model.range.to)}` : 'tidak ada transaksi pada filter ini'}{model.eliminasi ? ' · transaksi antarunit dieliminasi' : ''}
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return <div className={`fixed bottom-4 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 rounded-lg px-4 py-2 text-sm text-white shadow-lg ${toast.kind === 'err' ? 'bg-red-600' : 'bg-navy-900'}`}>{toast.msg}</div>;
}

export function useHashPage(valid) {
  const read = () => { const h = window.location.hash.replace('#', ''); return valid.includes(h) ? h : valid[0]; };
  const [page, setPage] = useState(read);
  useEffect(() => { const f = () => setPage(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const go = (p) => { try { window.location.hash = p; } catch { /* abaikan */ } setPage(p); window.scrollTo?.(0, 0); };
  return [valid.includes(page) ? page : valid[0], go];
}
