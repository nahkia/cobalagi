const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
export const rp = (v) => (v == null ? null : `${v < 0 ? '−' : ''}Rp ${nf.format(Math.abs(Math.round(v)))}`);
export const rpShort = (v) => {
  if (v == null) return null; const a = Math.abs(v); const s = v < 0 ? '−' : '';
  if (a >= 1e9) return `${s}Rp ${nf1.format(a / 1e9)} M`;
  if (a >= 1e6) return `${s}Rp ${nf1.format(a / 1e6)} jt`;
  if (a >= 1e3) return `${s}Rp ${nf1.format(a / 1e3)} rb`;
  return `${s}Rp ${nf.format(a)}`;
};
export const axisRp = (v) => { const a = Math.abs(v); return a >= 1e9 ? `${nf1.format(v / 1e9)} M` : a >= 1e6 ? `${nf1.format(v / 1e6)} jt` : a >= 1e3 ? `${nf1.format(v / 1e3)} rb` : nf.format(v); };
export const num = (v) => (v == null ? null : nf.format(v));
export const num1 = (v) => (v == null ? null : nf1.format(v));
export const pct = (v, d = 1) => (v == null ? null : (d = typeof d === 'number' ? d : 1, `${(v * 100).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d })}%`));
export const pctSigned = (v) => (v == null ? null : `${v >= 0 ? '+' : '−'}${pct(Math.abs(v))}`);
export const tgl = (iso) => { if (!iso) return '-'; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
export const FORMATS = { rp, rpShort, num, num1, pct, pctSigned, tgl };
