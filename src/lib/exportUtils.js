// Ekspor Excel/PDF. Pustaka dimuat malas (dynamic import) agar halaman awal tetap ringan.
export async function exportXlsx(sheets, filename) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  sheets.forEach((s) => {
    const ws = XLSX.utils.aoa_to_sheet([s.header, ...s.rows]);
    ws['!cols'] = s.header.map((h, i) => ({ wch: Math.min(40, Math.max(String(h).length + 2, ...s.rows.slice(0, 50).map((r) => String(r[i] ?? '').length + 2))) }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`, { cellDates: true });
}

export async function exportPdf({ title, subtitle, columns, rows, filename, simulasi = true, landscape = false }) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ orientation: landscape || columns.length > 7 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(14); doc.setTextColor(11, 26, 53); doc.text(title, 40, 44);
  doc.setFontSize(9); doc.setTextColor(90, 122, 166);
  if (subtitle) doc.text(subtitle, 40, 60);
  if (simulasi) { doc.setTextColor(180, 83, 9); doc.text('DATA SIMULASI — bukan laporan keuangan resmi', 40, 74); }
  autoTable(doc, { head: [columns], body: rows, startY: 86, styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [18, 37, 74] }, alternateRowStyles: { fillColor: [241, 245, 250] } });
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export async function safeRun(fn, notify) {
  try { await fn(); notify?.('Berkas dibuat. Jika unduhan tidak muncul (mode pratinjau/sandbox), jalankan aplikasi sebagai website mandiri.'); }
  catch (e) { notify?.(`Gagal mengekspor: ${e.message || e}`, 'err'); }
}
