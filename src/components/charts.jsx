import React, { useState } from 'react';
import { ResponsiveContainer } from 'recharts';
import { Tabs } from './ui.jsx';

export { ResponsiveContainer };
export const GRANS = [{ id: 'harian', label: 'Harian' }, { id: 'mingguan', label: 'Mingguan' }, { id: 'bulanan', label: 'Bulanan' }];
export const GRANS_NO_DAY = GRANS;

export function useGran(initial = 'mingguan') { const [g, setG] = useState(initial); return [g, setG, <Tabs key="g" size="sm" tabs={GRANS} value={g} onChange={setG} />]; }

export function ChartBox({ h = 280, children, empty }) {
  if (empty) return <div className="grid place-items-center rounded-lg bg-navy-50 text-sm text-navy-500" style={{ height: h }}>Tidak ada data pada filter ini.</div>;
  return <div className="min-w-0" style={{ width: '100%', height: h }}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;
}
