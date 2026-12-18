import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Search } from 'lucide-react';
import { SimTag } from './ui.jsx';
import { exportPdf, exportXlsx, safeRun } from '../lib/exportUtils.js';
import { useApp } from '../store.jsx';

// columns: [{ key, label, align, render(row), value(row) (untuk urut/cari/ekspor), fmt(v) (teks ekspor) }]
export default function DataTable({ title, columns, rows, pageSize = 10, exportName, subtitle, onRowClick, footer, searchable = true, empty = 'Tidak ada data pada filter ini.', actions, selectedKey, rowKey = (r, i) => r.id ?? i }) {
  const { notify } = useApp();
  const [q, setQ] = useState(''); const [sort, setSort] = useState(null); const [page, setPage] = useState(0);
  const val = (c, r) => (c.value ? c.value(r) : r[c.key]);
  const text = (c, r) => { const v = val(c, r); return v == null ? '' : c.fmt ? c.fmt(v, r) : String(v); };

  const data = useMemo(() => {
    let d = rows;
    if (q.trim()) { const s = q.trim().toLowerCase(); d = d.filter((r) => columns.some((c) => text(c, r).toLowerCase().includes(s))); }
    if (sort) { const c = columns.find((x) => x.key === sort.key); d = [...d].sort((a, b) => { const x = val(c, a); const y = val(c, b); const r = x == null ? -1 : y == null ? 1 : typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id'); return sort.dir === 'asc' ? r : -r; }); }
    return d;
  }, [rows, q, sort, columns]);
  const pages = Math.max(1, Math.ceil(data.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const view = data.slice(cur * pageSize, cur * pageSize + pageSize);
  const toggle = (k) => setSort((s) => (s?.key === k ? (s.dir === 'asc' ? { key: k, dir: 'desc' } : null) : { key: k, dir: 'asc' }));

  const header = columns.map((c) => c.label);
  const body = () => data.map((r) => columns.map((c) => { const v = val(c, r); return c.exportRaw ? v : text(c, r); }));
  const name = exportName || title || 'data';

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">{title && <h3 className="text-sm font-semibold text-navy-900 sm:text-base">{title} <span className="ml-1 align-middle"><SimTag /></span></h3>}{subtitle && <p className="text-xs text-navy-500">{subtitle}</p>}</div>
        <div className="flex flex-wrap items-center gap-2">
          {searchable && <div className="relative"><Search className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-navy-400" /><input className="input w-40 pl-8 sm:w-52" placeholder="Cari…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} /></div>}
          {actions}
          {exportName !== false && <>
            <button className="btn" title="Ekspor Excel" onClick={() => safeRun(() => exportXlsx([{ name: name.slice(0, 31), header, rows: body() }], name), notify)}><FileSpreadsheet className="h-4 w-4" /><span className="hidden sm:inline">Excel</span></button>
            <button className="btn" title="Ekspor PDF" onClick={() => safeRun(() => exportPdf({ title: title || name, columns: header, rows: body().map((r) => r.map((x) => (x == null ? '' : String(x)))), filename: name }), notify)}><FileText className="h-4 w-4" /><span className="hidden sm:inline">PDF</span></button>
          </>}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-navy-100">
        <table className="min-w-full">
          <thead><tr>{columns.map((c) => (
            <th key={c.key} className={`th cursor-pointer select-none ${c.align === 'right' ? 'text-right' : ''}`} onClick={() => toggle(c.key)}>
              <span className="inline-flex items-center gap-1">{c.label}{sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</span>
            </th>))}</tr></thead>
          <tbody>
            {view.length === 0 && <tr><td className="td text-center text-navy-500" colSpan={columns.length}>{empty}</td></tr>}
            {view.map((r, i) => (
              <tr key={rowKey(r, i)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={`${onRowClick ? 'cursor-pointer hover:bg-leaf-50/50' : 'hover:bg-navy-50/50'} ${selectedKey != null && selectedKey === rowKey(r, i) ? 'bg-leaf-50' : ''}`}>
                {columns.map((c) => <td key={c.key} className={`td ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>{c.render ? c.render(r) : text(c, r)}</td>)}
              </tr>
            ))}
          </tbody>
          {footer && <tfoot><tr className="bg-navy-50 font-semibold">{columns.map((c, i) => <td key={c.key} className={`td ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>{footer[c.key] !== undefined ? footer[c.key] : i === 0 ? 'Total' : ''}</td>)}</tr></tfoot>}
        </table>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-navy-500">
        <span>{data.length} baris{q && ` (dari ${rows.length})`}</span>
        {pages > 1 && <div className="flex items-center gap-1"><button className="btn px-2 py-1" disabled={cur === 0} onClick={() => setPage(cur - 1)}><ChevronLeft className="h-4 w-4" /></button><span>Hal. {cur + 1}/{pages}</span><button className="btn px-2 py-1" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}><ChevronRight className="h-4 w-4" /></button></div>}
      </div>
    </div>
  );
}
