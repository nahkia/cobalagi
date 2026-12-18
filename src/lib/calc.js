// Mesin perhitungan keuangan. Semua fungsi murni (tanpa React) sehingga bisa diuji di Node.
// Konvensi: nilai null = DATA BELUM TERSEDIA (tidak boleh diganti 0 atau diperkirakan diam-diam).

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const pad = (n) => String(n).padStart(2, '0');
export const sum = (arr, f) => arr.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
export const ratio = (a, b) => (a == null || b == null || !b ? null : a / b);
export const addN = (a, b) => (a == null || b == null ? null : a + b);
export const subN = (a, b) => (a == null || b == null ? null : a - b);
export const dayOf = (iso) => +iso.slice(8, 10);
export const weekOf = (iso) => Math.min(5, Math.ceil(dayOf(iso) / 7));
export const daysInMonth = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
export const labelDay = (iso) => `${dayOf(iso)} ${MON3[+iso.slice(5, 7) - 1]}`;
export const labelMonth = (ym) => `${MON3[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
export const isoAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const isoDiff = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000);

export const defaultFilters = { tahun: 'all', bulan: 'all', minggu: 'all', from: '', to: '', wilayah: 'all', klaster: 'all', unit: 'all' };

export function dateMatcher(f) {
  return (iso) => {
    if (!iso) return false;
    if (f.tahun !== 'all' && iso.slice(0, 4) !== f.tahun) return false;
    if (f.bulan !== 'all' && iso.slice(5, 7) !== f.bulan) return false;
    if (f.minggu !== 'all' && weekOf(iso) !== Number(f.minggu)) return false;
    if (f.from && iso < f.from) return false;
    if (f.to && iso > f.to) return false;
    return true;
  };
}

export function selectUnits(units, f, scopeUnit) {
  return units
    .filter((u) => (f.wilayah === 'all' || u.wilayah === f.wilayah) && (f.klaster === 'all' || u.klaster === f.klaster) && (f.unit === 'all' || u.kode === f.unit) && (!scopeUnit || u.kode === scopeUnit))
    .map((u) => u.kode);
}

// Cakupan bulan: berapa bagian bulan `ym` yang dipilih filter (0..1)
export function monthCoverage(match, ym) {
  const dim = daysInMonth(ym); let n = 0;
  for (let d = 1; d <= dim; d++) if (match(`${ym}-${pad(d)}`)) n++;
  return n / dim;
}

// Alokasi nilai bulanan (beban operasional, target, dsb.) ke filter.
// Penuh -> nilai utuh. Sebagian -> null (DATA BELUM TERSEDIA) kecuali pengguna mengaktifkan alokasi proporsional.
export function allocateMonthly(records, field, match, prorate) {
  let total = 0; let touched = false; let partial = false; let any = false;
  for (const r of records) {
    const cov = monthCoverage(match, r.periode);
    if (cov === 0) continue;
    touched = true;
    const v = r[field];
    if (v == null) { any = true; return { value: null, status: 'kosong' }; }
    if (cov < 1) { partial = true; if (prorate) total += v * cov; } else total += v;
  }
  if (!touched) return { value: null, status: 'tidak-ada' };
  if (partial && !prorate) return { value: null, status: 'sebagian' };
  return { value: total, status: partial ? 'proporsional' : 'penuh' };
}

const inSet = (set) => (r) => set.has(r.unit);

// ---------- Metrik per unit (nilai aditif) ----------
export function unitRaw(db, kode, match, { prorate = false, eliminasi = false } = {}) {
  const P = db.penjualan.filter((r) => r.unit === kode && match(r.tanggal) && !(eliminasi && r.antarunit));
  const B = db.pembelian.filter((r) => r.unit === kode && match(r.tanggal));
  const R = db.produksi.filter((r) => r.unit === kode && match(r.tanggal));
  const O = db.bop.filter((r) => r.unit === kode && match(r.tanggal));
  const K = db.kas.filter((r) => r.unit === kode && match(r.tanggal));
  const bahan = (n) => sum(B.filter((r) => r.bahan.toLowerCase().includes(n)), (r) => r.total);
  const x = {
    trx: P.length,
    omzet: sum(P, (r) => r.bruto), retur: sum(P, (r) => r.returNilai), diskon: sum(P, (r) => r.diskon), bersih: sum(P, (r) => r.bersih),
    tunai: sum(P.filter((r) => r.jenis === 'Tunai'), (r) => r.bersih), kredit: sum(P.filter((r) => r.jenis === 'Kredit'), (r) => r.bersih),
    qty: sum(P, (r) => r.qty), returQty: sum(P, (r) => r.returQty),
    kedelai: sum(R, (r) => r.kedelaiRp), ragi: sum(R, (r) => r.ragiRp), plastik: sum(R, (r) => r.plastikRp),
    kedelaiKg: sum(R, (r) => r.kedelaiKg),
    tkl: sum(O, (r) => r.tkl), gas: sum(O, (r) => r.gas), listrik: sum(O, (r) => r.listrik), air: sum(O, (r) => r.air),
    pemeliharaan: sum(O, (r) => r.pemeliharaan), penyusutan: sum(O, (r) => r.penyusutan),
    produksi: sum(R, (r) => r.jumlah), gagal: sum(R, (r) => r.gagal), layak: sum(R, (r) => r.layak),
    beliKedelai: bahan('kedelai'), beliRagi: bahan('ragi'), beliPlastik: bahan('plastik'), beliTotal: sum(B, (r) => r.total),
    kasMasuk: sum(K, (r) => r.masuk), kasKeluar: sum(K, (r) => r.keluar),
  };
  x.bahan = x.kedelai + x.ragi + x.plastik;
  x.bop = x.gas + x.listrik + x.air + x.pemeliharaan + x.penyusutan;
  x.biayaProduksi = x.bahan + x.tkl + x.bop; // HPP produksi
  x.hppPerPcs = x.produksi ? x.biayaProduksi / x.produksi : null;
  // HPP penjualan = biaya per pcs produksi x pcs terjual (metode rata-rata; sama dengan estimasi di file sumber)
  x.hppPenjualan = x.qty === 0 ? 0 : x.hppPerPcs == null ? null : x.hppPerPcs * x.qty;
  x.labaKotor = subN(x.bersih, x.hppPenjualan);
  const lain = db.lainnya.filter((r) => r.unit === kode);
  const tg = db.target.filter((r) => r.unit === kode);
  const al = (rec, f) => allocateMonthly(rec, f, match, prorate);
  const opex = al(lain, 'bebanOperasional'); const pl = al(lain, 'pendapatanLain');
  x.opex = opex.value; x.opexStatus = opex.status;
  x.pendapatanLain = pl.value;
  // Beban lain-lain & pajak: null di sumber = tidak tersedia
  const bl = al(lain, 'bebanLain'); const bp = al(lain, 'bebanPajak');
  x.bebanLain = bl.value; x.bebanPajak = bp.value;
  x.targetOmzet = al(tg, 'omzet').value; x.targetLaba = al(tg, 'laba').value;
  const tOmz = al(tg, 'omzet');
  x.targetStatus = tOmz.status;
  return x;
}

const ADD = ['trx', 'omzet', 'retur', 'diskon', 'bersih', 'tunai', 'kredit', 'qty', 'returQty', 'kedelai', 'ragi', 'plastik', 'kedelaiKg', 'tkl', 'gas', 'listrik', 'air', 'pemeliharaan', 'penyusutan', 'produksi', 'gagal', 'layak', 'beliKedelai', 'beliRagi', 'beliPlastik', 'beliTotal', 'kasMasuk', 'kasKeluar', 'bahan', 'bop', 'biayaProduksi'];
const ADDN = ['hppPenjualan', 'opex', 'pendapatanLain', 'targetOmzet', 'targetLaba'];
// beban lain-lain/pajak: bila semua unit null => tetap null (belum tersedia)
const ADDN_ALLNULL = ['bebanLain', 'bebanPajak'];

export function finalize(x) {
  const m = { ...x };
  m.hppPerPcs = m.produksi ? m.biayaProduksi / m.produksi : null;
  m.hppPerPcsLayak = m.layak ? m.biayaProduksi / m.layak : null;
  m.biayaBelumTerjual = subN(m.biayaProduksi, m.hppPenjualan); // biaya produksi yang masuk persediaan barang jadi
  m.labaKotor = subN(m.bersih, m.hppPenjualan);
  m.labaOperasional = subN(m.labaKotor, m.opex);
  const lainNet = m.opex == null ? null : (m.pendapatanLain ?? 0) - (m.bebanLain ?? 0);
  m.labaSebelumPajak = m.labaOperasional == null ? null : m.labaOperasional + lainNet;
  m.labaBersih = m.labaSebelumPajak == null ? null : m.labaSebelumPajak - (m.bebanPajak ?? 0);
  m.gpm = ratio(m.labaKotor, m.bersih); m.opm = ratio(m.labaOperasional, m.bersih); m.npm = ratio(m.labaBersih, m.bersih);
  m.hppPct = ratio(m.hppPenjualan, m.omzet); m.bopPct = ratio(m.bop, m.omzet); m.opexPct = ratio(m.opex, m.omzet);
  m.biayaProduksiPct = ratio(m.biayaProduksi, m.omzet);
  m.pencapaianOmzet = ratio(m.omzet, m.targetOmzet); m.pencapaianLaba = ratio(m.labaBersih, m.targetLaba);
  m.kasNet = m.kasMasuk - m.kasKeluar;
  return m;
}

export function consolidate(list) {
  if (!list.length) return finalize({ ...Object.fromEntries(ADD.map((k) => [k, 0])), hppPenjualan: 0, opex: null, pendapatanLain: null, targetOmzet: null, targetLaba: null, bebanLain: null, bebanPajak: null, opexStatus: 'tidak-ada', targetStatus: 'tidak-ada' });
  const out = {};
  ADD.forEach((k) => { out[k] = sum(list, (x) => x[k]); });
  ADDN.forEach((k) => { out[k] = list.reduce((s, x) => addN(s, x[k]), 0); });
  ADDN_ALLNULL.forEach((k) => { const v = list.filter((x) => x[k] != null); out[k] = v.length ? sum(v, (x) => x[k]) : null; });
  out.opexStatus = list.every((x) => x.opexStatus === list[0].opexStatus) ? list[0].opexStatus : 'campuran';
  out.targetStatus = list[0].targetStatus;
  return finalize(out);
}

// ---------- Model lengkap untuk satu keadaan filter ----------
export function buildModel(db, filters, settings = {}, scopeUnit = null) {
  const prorate = !!settings.prorate;
  const match = dateMatcher(filters);
  const kodes = selectUnits(db.units, filters, scopeUnit);
  const set = new Set(kodes);
  const eliminasi = kodes.length > 1;
  const perUnit = kodes.map((k) => ({ unit: db.units.find((u) => u.kode === k), m: finalize(unitRaw(db, k, match, { prorate, eliminasi: false })) }));
  const raws = kodes.map((k) => unitRaw(db, k, match, { prorate, eliminasi }));
  const m = consolidate(raws);
  const rows = {
    penjualan: db.penjualan.filter((r) => set.has(r.unit) && match(r.tanggal) && !(eliminasi && r.antarunit)),
    pembelian: db.pembelian.filter((r) => set.has(r.unit) && match(r.tanggal)),
    produksi: db.produksi.filter((r) => set.has(r.unit) && match(r.tanggal)),
    bop: db.bop.filter((r) => set.has(r.unit) && match(r.tanggal)),
    kas: db.kas.filter((r) => set.has(r.unit) && match(r.tanggal)),
  };
  const hppByUnit = Object.fromEntries(raws.map((r, i) => [kodes[i], r.hppPerPcs]));
  const dates = rows.penjualan.map((r) => r.tanggal).sort();
  const range = dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null;
  const model = { filters, match, kodes, set, eliminasi, perUnit, m, rows, hppByUnit, range, prorate };
  model.series = {
    harian: buildSeries(model, 'harian'),
    mingguan: buildSeries(model, 'mingguan'),
    bulanan: buildSeries(model, 'bulanan'),
  };
  // Laba bersih per bulan (null bila bulan tidak tercakup penuh dan alokasi proporsional nonaktif)
  model.series.bulanan.forEach((b) => {
    const rs = kodes.map((k) => unitRaw(db, k, (iso) => iso.slice(0, 7) === b.ym && match(iso), { prorate, eliminasi }));
    const c = consolidate(rs); b.labaBersih = c.labaBersih; b.labaOperasional = c.labaOperasional; b.opex = c.opex;
  });
  model.prior = priorMetrics(db, model, settings, scopeUnit);
  model.growth = {
    omzet: model.prior ? ratio(m.omzet - model.prior.omzet, model.prior.omzet) : null,
    labaKotor: model.prior && m.labaKotor != null && model.prior.labaKotor != null ? ratio(m.labaKotor - model.prior.labaKotor, Math.abs(model.prior.labaKotor)) : null,
  };
  return model;
}

function bucketKey(iso, g) { return g === 'harian' ? iso : g === 'mingguan' ? `${iso.slice(0, 7)}-W${weekOf(iso)}` : iso.slice(0, 7); }

export function buildSeries(model, g) {
  const { rows, hppByUnit } = model;
  const map = new Map();
  const get = (iso) => {
    const key = bucketKey(iso, g);
    if (!map.has(key)) {
      const ym = iso.slice(0, 7);
      map.set(key, { key, ym, week: weekOf(iso), dates: new Set(), omzet: 0, bersih: 0, retur: 0, diskon: 0, hpp: 0, qty: 0, bop: 0, tkl: 0, bahan: 0, biayaProduksi: 0, produksi: 0, beli: 0, kas: 0, kasMasuk: 0, kasKeluar: 0, kredit: 0, tunai: 0 });
    }
    const b = map.get(key); b.dates.add(iso); return b;
  };
  rows.penjualan.forEach((r) => {
    const b = get(r.tanggal); b.omzet += r.bruto; b.bersih += r.bersih; b.retur += r.returNilai; b.diskon += r.diskon; b.qty += r.qty;
    b.hpp += hppByUnit[r.unit] == null ? 0 : hppByUnit[r.unit] * r.qty;
    if (r.jenis === 'Kredit') b.kredit += r.bersih; else b.tunai += r.bersih;
  });
  rows.bop.forEach((r) => { const b = get(r.tanggal); const o = r.gas + r.listrik + r.air + r.pemeliharaan + r.penyusutan; b.bop += o; b.tkl += r.tkl; b.biayaProduksi += o + r.tkl; });
  rows.produksi.forEach((r) => { const b = get(r.tanggal); const bh = r.kedelaiRp + r.ragiRp + r.plastikRp; b.bahan += bh; b.biayaProduksi += bh; b.produksi += r.jumlah; });
  rows.pembelian.forEach((r) => { get(r.tanggal).beli += r.total; });
  rows.kas.forEach((r) => { const b = get(r.tanggal); b.kasMasuk += r.masuk; b.kasKeluar += r.keluar; });
  const arr = [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
  arr.forEach((b, i) => {
    b.hari = b.dates.size; const first = [...b.dates].sort()[0];
    b.label = g === 'harian' ? labelDay(first) : g === 'mingguan' ? `M${b.week} ${MON3[+b.ym.slice(5, 7) - 1]}` : labelMonth(b.ym);
    b.labaKotor = b.bersih - b.hpp;
    b.rataOmzet = b.hari ? b.omzet / b.hari : 0;
    b.growth = i > 0 && arr[i - 1].rataOmzet ? b.rataOmzet / arr[i - 1].rataOmzet - 1 : null;
    const pl = i > 0 ? arr[i - 1].labaKotor / (arr[i - 1].hari || 1) : null;
    b.growthLaba = pl ? (b.labaKotor / (b.hari || 1)) / pl - 1 : null;
    b.kas = b.kasMasuk - b.kasKeluar;
    b.hppPcs = b.produksi ? b.biayaProduksi / b.produksi : null; b.hppPct = b.omzet ? b.hpp / b.omzet : null; b.bopPct = b.omzet ? b.bop / b.omzet : null;
  });
  return arr;
}

// Periode pembanding: jendela waktu sama panjang tepat sebelum rentang terpilih. null bila tidak ada data.
function priorMetrics(db, model, settings, scopeUnit) {
  if (!model.range) return null;
  const f = model.filters;
  let from = model.range.from; let to = model.range.to;
  // filter bulan penuh -> bulan sebelumnya (kalender); selain itu jendela sama panjang
  let pFrom; let pTo;
  if (f.bulan !== 'all' && f.minggu === 'all' && !f.from && !f.to) {
    const y = +f.tahun === +f.tahun ? +f.tahun : +from.slice(0, 4); const mo = +f.bulan;
    const py = mo === 1 ? y - 1 : y; const pm = mo === 1 ? 12 : mo - 1;
    pFrom = `${py}-${pad(pm)}-01`; pTo = `${py}-${pad(pm)}-${pad(daysInMonth(`${py}-${pad(pm)}`))}`;
  } else {
    const len = isoDiff(from, to) + 1; pTo = isoAdd(from, -1); pFrom = isoAdd(from, -len);
  }
  const match = (iso) => iso >= pFrom && iso <= pTo;
  const raws = model.kodes.map((k) => unitRaw(db, k, match, { prorate: !!settings.prorate, eliminasi: model.eliminasi }));
  const c = consolidate(raws);
  return c.trx === 0 ? null : { ...c, from: pFrom, to: pTo };
}

// ---------- Neraca ----------
export function selectNeraca(db, kodes, endDate) {
  const recs = kodes.map((k) => {
    const list = db.neraca.filter((n) => n.unit === k && (!endDate || n.tanggal <= endDate)).sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
    return list[0] || null;
  }).filter(Boolean);
  if (!recs.length) return null;
  const f = (k) => sum(recs, (r) => r[k]);
  const n = { tanggal: recs.map((r) => r.tanggal).sort().pop(), jumlahUnit: recs.length, kas: f('kas'), piutang: f('piutang'), persediaan: f('persediaan'), asetTetap: f('asetTetap'), utangUsaha: f('utangUsaha'), pinjaman: f('pinjaman'), ekuitasLain: f('ekuitasLain'), labaBerjalan: f('labaBerjalan') };
  n.totalAset = n.kas + n.piutang + n.persediaan + n.asetTetap;
  n.totalKewajiban = n.utangUsaha + n.pinjaman;
  n.totalEkuitas = n.ekuitasLain + n.labaBerjalan;
  n.selisih = n.totalAset - (n.totalKewajiban + n.totalEkuitas);
  n.seimbang = Math.abs(n.selisih) < 1;
  return n;
}

// Saldo kas harian (running). Saldo awal diturunkan dari neraca (saldo akhir - mutasi) dan wajib dilabeli "turunan".
export function kasSeries(db, kodes, match) {
  const set = new Set(kodes);
  const all = db.kas.filter((r) => set.has(r.unit)).sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1));
  const neraca = selectNeraca(db, kodes, null);
  let opening = null;
  if (neraca) { const upto = all.filter((r) => r.tanggal <= neraca.tanggal); opening = neraca.kas - sum(upto, (r) => r.masuk - r.keluar); }
  const byDate = new Map();
  all.forEach((r) => { const b = byDate.get(r.tanggal) || { tanggal: r.tanggal, masuk: 0, keluar: 0 }; b.masuk += r.masuk; b.keluar += r.keluar; byDate.set(r.tanggal, b); });
  let run = opening; const out = [];
  [...byDate.values()].forEach((b) => {
    run = run == null ? null : run + b.masuk - b.keluar;
    if (match(b.tanggal)) out.push({ ...b, net: b.masuk - b.keluar, saldo: run, label: labelDay(b.tanggal) });
  });
  return { opening, series: out };
}

// ---------- Validasi & kualitas data ----------
export function runChecks(db) {
  const checks = []; const add = (nama, ok, detail, level = ok ? 'ok' : 'gagal') => checks.push({ nama, ok, detail, level });
  const bad = (rows, fn) => rows.filter((r) => !fn(r)).length;
  add('Penjualan bersih = bruto − retur − diskon (tiap transaksi)', bad(db.penjualan, (r) => Math.abs(r.bruto - r.returNilai - r.diskon - r.bersih) < 1) === 0, `${db.penjualan.length} transaksi diperiksa`);
  add('Penjualan bruto = qty × harga', bad(db.penjualan, (r) => Math.abs(r.qty * r.harga - r.bruto) < 1) === 0, 'Konsistensi baris penjualan');
  add('Total biaya produksi harian = jumlah komponen', bad(db.bop, (r) => Math.abs(r.gas + r.listrik + r.air + r.pemeliharaan + r.penyusutan + r.tkl - r.total) < 1) === 0, 'BOP + tenaga kerja langsung');
  add('Produk layak = produksi − gagal', bad(db.produksi, (r) => r.jumlah - r.gagal === r.layak) === 0, `${db.produksi.length} hari produksi`);
  add('Total pembelian = jumlah × harga satuan', bad(db.pembelian, (r) => Math.abs(r.jumlah * r.harga - r.total) < 1) === 0, `${db.pembelian.length} baris pembelian`);
  db.units.forEach((u) => {
    const match = () => true; const raw = unitRaw(db, u.kode, match, {}); const m = finalize(raw);
    const lr = db.lainnya.find((l) => l.unit === u.kode); const ref = lr?.referensi;
    if (ref) {
      const dif = (a, b) => a != null && b != null && Math.abs(a - b) <= 1;
      add(`[${u.kode}] Penjualan bersih sama dengan file sumber`, dif(m.bersih, ref.penjualanBersih), `Hitung ${Math.round(m.bersih)} vs sumber ${ref.penjualanBersih}`);
      add(`[${u.kode}] Bahan baku terpakai sama dengan file sumber`, dif(m.bahan, ref.bahanTerpakai), `Hitung ${Math.round(m.bahan)} vs sumber ${ref.bahanTerpakai}`);
      add(`[${u.kode}] Estimasi HPP penjualan sama dengan file sumber`, dif(m.hppPenjualan, ref.hppPenjualan), `Hitung ${Math.round(m.hppPenjualan)} vs sumber ${ref.hppPenjualan}`);
      const mm = finalize(unitRaw(db, u.kode, (iso) => iso.slice(0, 7) === lr.periode, {}));
      add(`[${u.kode}] Laba sebelum pajak sama dengan file sumber`, dif(mm.labaSebelumPajak, ref.labaSebelumPajak), `Hitung ${mm.labaSebelumPajak == null ? '-' : Math.round(mm.labaSebelumPajak)} vs sumber ${ref.labaSebelumPajak}`);
    }
    const n = selectNeraca(db, [u.kode], null);
    if (n) {
      add(`[${u.kode}] Neraca seimbang (Aset = Kewajiban + Ekuitas)`, n.seimbang, n.seimbang ? 'Selisih 0' : `Selisih ${Math.round(n.selisih)}`);
      const ytd = finalize(unitRaw(db, u.kode, (iso) => iso.slice(0, 4) === n.tanggal.slice(0, 4) && iso <= n.tanggal, {}));
      add(`[${u.kode}] Laba tahun berjalan di neraca = laba bersih laba rugi`, ytd.labaBersih != null && Math.abs(ytd.labaBersih - n.labaBerjalan) <= 1, `Neraca ${Math.round(n.labaBerjalan)} vs laba rugi ${ytd.labaBersih == null ? '-' : Math.round(ytd.labaBersih)}`);
      add(`[${u.kode}] Ekuitas lainnya merupakan angka penyeimbang (bukan modal/laba ditahan)`, false, 'Sumber menyebut angka penyeimbang ilustratif. Rincian modal dan laba ditahan belum tersedia.', 'peringatan');
    }
    // pemakaian vs pembelian kedelai
    const kg = sum(db.pembelian.filter((p) => p.unit === u.kode && p.bahan.toLowerCase().includes('kedelai')), (p) => p.jumlah);
    if (kg > 0 && raw.kedelaiKg < kg * 0.1) add(`[${u.kode}] Pemakaian kedelai (kg) wajar terhadap pembelian`, false, `Pemakaian tercatat ${raw.kedelaiKg.toFixed(2)} kg vs pembelian ${kg} kg. Kemungkinan salah satuan/skala pada kolom pemakaian; nilai Rp pemakaian ikut kecil.`, 'peringatan');
  });
  add('Data tidak tersedia pada sumber', false, 'Pelanggan, umur piutang, riwayat pembayaran, saldo bank, stok awal & rincian WIP/barang jadi, rincian aset tetap, pajak, data bulan sebelumnya.', 'peringatan');
  return checks;
}

// Rata-rata target persentase (HPP/BOP terhadap omzet) untuk unit & bulan yang tercakup rentang data
export function targetPct(db, model, field) {
  if (!model.range) return null;
  const a = model.range.from.slice(0, 7); const b = model.range.to.slice(0, 7);
  const t = db.target.filter((r) => model.set.has(r.unit) && r.periode >= a && r.periode <= b && r[field] != null);
  return t.length ? sum(t, (r) => r[field]) / t.length : null;
}

// Kelompokkan baris harian ke harian/mingguan/bulanan dengan penjumlahan field tertentu
export function groupRows(rows, g, fields, dateKey = 'tanggal') {
  const map = new Map();
  rows.forEach((r) => {
    const iso = r[dateKey]; const key = bucketKey(iso, g);
    if (!map.has(key)) map.set(key, { key, label: g === 'harian' ? labelDay(iso) : g === 'mingguan' ? `M${weekOf(iso)} ${MON3[+iso.slice(5, 7) - 1]}` : labelMonth(iso.slice(0, 7)), ...Object.fromEntries(fields.map((f) => [f, 0])) });
    const o = map.get(key); fields.forEach((f) => { o[f] += Number(typeof f === 'function' ? f(r) : r[f]) || 0; });
  });
  return [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}
