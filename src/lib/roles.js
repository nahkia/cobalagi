// Konsep hak akses (simulasi di sisi antarmuka). Penegakan sebenarnya dilakukan oleh Supabase Auth + Row Level Security.
export const MENU = [
  { id: 'dashboard', label: 'Dashboard Utama', icon: 'LayoutDashboard' },
  { id: 'omzet', label: 'Omzet Penjualan', icon: 'TrendingUp' },
  { id: 'hpp', label: 'Harga Pokok Produksi (HPP)', short: 'HPP', icon: 'Factory' },
  { id: 'bop', label: 'Biaya Overhead Pabrik (BOP)', short: 'BOP', icon: 'Zap' },
  { id: 'profit', label: 'Profitabilitas', icon: 'PiggyBank' },
  { id: 'labarugi', label: 'Laporan Laba Rugi', icon: 'FileText' },
  { id: 'neraca', label: 'Laporan Neraca', icon: 'Scale' },
  { id: 'persediaan', label: 'Persediaan', icon: 'Boxes' },
  { id: 'kas', label: 'Kas, Bank, dan Piutang', icon: 'Wallet' },
  { id: 'unit', label: 'Analisis Unit Usaha', icon: 'Building2' },
  { id: 'data', label: 'Data dan Pengaturan', icon: 'Settings' },
];
const ALL = MENU.map((m) => m.id);
export const ROLES = {
  admin: { label: 'Admin', desc: 'Mengelola seluruh data, pengguna, dan pengaturan.', menus: ALL, edit: true, import: true, users: true, scope: 'semua unit' },
  monev: { label: 'Monev Keuangan', desc: 'Melihat, menganalisis, mengimpor, dan mengelola laporan sesuai kewenangan.', menus: ALL, edit: true, import: true, users: false, scope: 'semua unit' },
  manajemen: { label: 'Manajemen', desc: 'Melihat dashboard konsolidasi, laporan, dan analisis kinerja.', menus: ALL.filter((m) => m !== 'data'), edit: false, import: false, users: false, scope: 'semua unit' },
  manager: { label: 'Manager Unit Usaha', desc: 'Melihat data unit usaha masing-masing.', menus: ALL.filter((m) => !['unit', 'data'].includes(m)), edit: false, import: false, users: false, scope: 'unit sendiri' },
};
