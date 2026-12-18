import React, { useState } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '../store.jsx';
import { FORMATS } from '../lib/format.js';

export const COLORS = { navy: '#1c3358', navy2: '#5a7aa6', navy3: '#b9c8de', green: '#12b76a', green2: '#6ce9a6', amber: '#f59e0b', red: '#dc2626', teal: '#0e9aa7' };
export const SERIES = [COLORS.navy, COLORS.green, COLORS.navy2, COLORS.amber, COLORS.teal, COLORS.navy3];

export const Icon = ({ name, className = 'w-4 h-4' }) => { const C = Icons[name] || Icons.Circle; return <C className={className} />; };

export function NA({ small, text = 'DATA BELUM TERSEDIA' }) {
  return <span className={`inline-flex items-center rounded border border-amber-300 bg-amber-50 font-semibold text-amber-800 ${small ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'}`}>{text}</span>;
}
export function SimTag() {
  const { meta } = useApp();
  if (!meta?.simulasi) return null;
  return <span title="Seluruh angka adalah data dummy" className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-amber-800 whitespace-nowrap">DATA SIMULASI</span>;
}
// Nilai terformat atau keterangan DATA BELUM TERSEDIA bila null
export function Val({ v, f = 'rp', small }) { const s = FORMATS[f](v); return s == null ? <NA small={small} /> : <>{s}</>; }

export function Delta({ v, suffix = '', invert = false }) {
  if (v == null) return <span className="text-xs text-navy-400">n/a</span>;
  const good = invert ? v < 0 : v >= 0;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${good ? 'text-leaf-700' : 'text-red-600'}`}>{v >= 0 ? <Icons.ArrowUpRight className="w-3.5 h-3.5" /> : <Icons.ArrowDownRight className="w-3.5 h-3.5" />}{FORMATS.pct(Math.abs(v))}{suffix}</span>;
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div><h1 className="text-xl font-bold text-navy-900 sm:text-2xl">{title}</h1>{subtitle && <p className="mt-0.5 text-sm text-navy-500">{subtitle}</p>}</div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

const TONES = { navy: 'bg-navy-50 text-navy-700', green: 'bg-leaf-50 text-leaf-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-600' };
export function StatCard({ title, value, f = 'rpShort', raw, sub, icon = 'Banknote', tone = 'navy', hint, children }) {
  const text = raw !== undefined ? raw : FORMATS[f](value);
  return (
    <div className="card p-4" title={hint}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-navy-500">{title}</div>
          <div className="mt-1 text-xl font-bold text-navy-900 sm:text-2xl truncate">{text == null ? <NA /> : text}</div>
        </div>
        <span className={`shrink-0 rounded-lg p-2 ${TONES[tone]}`}><Icon name={icon} className="w-5 h-5" /></span>
      </div>
      {sub && <div className="mt-1 text-xs text-navy-500">{sub}</div>}
      {children}
      <div className="mt-2"><SimTag /></div>
    </div>
  );
}

export function Section({ title, subtitle, actions, children, className = '' }) {
  return (
    <section className={`card min-w-0 p-4 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-sm font-semibold text-navy-900 sm:text-base">{title} {title && <span className="ml-1 align-middle"><SimTag /></span>}</h2>{subtitle && <p className="text-xs text-navy-500">{subtitle}</p>}</div>
          <div className="flex items-center gap-2">{actions}</div>
        </div>
      )}
      {children}
    </section>
  );
}

export function Tabs({ tabs, value, onChange, size = 'md' }) {
  return (
    <div className={`inline-flex max-w-full overflow-x-auto rounded-lg bg-navy-50 p-0.5 ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={`whitespace-nowrap rounded-md px-3 py-1 font-medium transition ${value === t.id ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-800'}`}>{t.label}</button>
      ))}
    </div>
  );
}

export function Progress({ value, target = 1, tone, label, right }) {
  if (value == null) return <div><div className="mb-1 flex justify-between text-xs text-navy-600"><span>{label}</span></div><NA small /></div>;
  const p = Math.max(0, Math.min(value / target, 1.2));
  const c = tone || (value / target >= 1 ? 'bg-leaf-500' : value / target >= 0.85 ? 'bg-leaf-400' : value / target >= 0.6 ? 'bg-amber-400' : 'bg-red-500');
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-navy-600"><span>{label}</span><span className="font-semibold text-navy-900">{right}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-navy-100"><div className={`h-full rounded-full ${c}`} style={{ width: `${Math.min(p, 1) * 100}%` }} /></div>
    </div>
  );
}

export function Notice({ kind = 'info', title, children }) {
  const k = { info: 'border-navy-200 bg-navy-50 text-navy-700', warn: 'border-amber-300 bg-amber-50 text-amber-900', ok: 'border-leaf-300 bg-leaf-50 text-leaf-800', err: 'border-red-300 bg-red-50 text-red-800' }[kind];
  const ic = { info: 'Info', warn: 'TriangleAlert', ok: 'CircleCheck', err: 'CircleAlert' }[kind];
  return (
    <div className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${k}`}>
      <Icon name={ic} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{title && <div className="font-semibold">{title}</div>}<div className="text-[13px] leading-snug">{children}</div></div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="sticky top-0 flex items-center justify-between border-b border-navy-100 bg-white px-4 py-3"><h3 className="font-semibold text-navy-900">{title}</h3><button className="rounded p-1 text-navy-400 hover:bg-navy-50" onClick={onClose} aria-label="Tutup"><Icons.X className="h-5 w-5" /></button></div>
        <div className="p-4">{children}</div>
        {footer && <div className="sticky bottom-0 flex justify-end gap-2 border-t border-navy-100 bg-white px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function useConfirm() {
  const [state, set] = useState(null);
  const ask = (msg, onYes) => set({ msg, onYes });
  const node = state && (
    <Modal title="Konfirmasi" onClose={() => set(null)} footer={<><button className="btn" onClick={() => set(null)}>Batal</button><button className="btn btn-danger" onClick={() => { state.onYes(); set(null); }}>Ya, lanjutkan</button></>}>
      <p className="text-sm text-navy-700">{state.msg}</p>
    </Modal>
  );
  return [ask, node];
}

export const tooltipStyle = { borderRadius: 8, border: '1px solid #dfe7f2', fontSize: 12, boxShadow: '0 2px 8px rgba(11,26,53,.08)' };
export const axisProps = { tick: { fontSize: 11, fill: '#5a7aa6' }, tickLine: false, axisLine: { stroke: '#dfe7f2' } };
