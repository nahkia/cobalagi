import React, { Suspense, useState } from 'react';
import { useApp } from './store.jsx';
import { MENU } from './lib/roles.js';
import { FilterBar, Sidebar, Toast, Topbar, useHashPage } from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Omzet from './pages/Omzet.jsx';
import Hpp from './pages/Hpp.jsx';
import Bop from './pages/Bop.jsx';
import Profit from './pages/Profit.jsx';
import LabaRugi from './pages/LabaRugi.jsx';
import Neraca from './pages/Neraca.jsx';
import Persediaan from './pages/Persediaan.jsx';
import Kas from './pages/Kas.jsx';
import Unit from './pages/Unit.jsx';
import DataPengaturan from './pages/DataPengaturan.jsx';

const PAGES = { dashboard: Dashboard, omzet: Omzet, hpp: Hpp, bop: Bop, profit: Profit, labarugi: LabaRugi, neraca: Neraca, persediaan: Persediaan, kas: Kas, unit: Unit, data: DataPengaturan };

export default function App() {
  const { perms } = useApp();
  const allowed = MENU.map((m) => m.id).filter((id) => perms.menus.includes(id));
  const [page, go] = useHashPage(allowed);
  const [open, setOpen] = useState(false);
  const Page = PAGES[page];
  return (
    <div className="min-h-full">
      <Sidebar page={page} go={go} open={open} setOpen={setOpen} />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setOpen(true)} />
        <FilterBar />
        <main className="mx-auto max-w-[1500px] p-3 sm:p-5">
          <Suspense fallback={<div className="p-6 text-sm text-navy-500">Memuat…</div>}><Page go={go} /></Suspense>
          <footer className="mt-8 border-t border-navy-100 pt-3 text-center text-[11px] text-navy-400">Dashboard Keuangan Manufaktur Tempe · seluruh angka adalah DATA SIMULASI · bukan laporan keuangan resmi</footer>
        </main>
      </div>
      <Toast />
    </div>
  );
}
