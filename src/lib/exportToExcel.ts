import * as XLSX from 'xlsx';

export function exportToExcel(data: Record<string, any>[], columns: { key: string; header: string }[], fileName: string) {
  if (data.length === 0) {
    return;
  }

  const worksheetData = data.map(row => {
    const obj: Record<string, any> = {};
    columns.forEach(col => {
      const keys = col.key.split('.');
      let value: any = row;
      for (const k of keys) {
        value = value?.[k];
      }
      obj[col.header] = value ?? '';
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(worksheetData);

  // Auto-width columns
  const colWidths = columns.map(col => {
    const maxLen = Math.max(
      col.header.length,
      ...worksheetData.map(r => String(r[col.header] ?? '').length)
    );
    return { wch: Math.min(maxLen + 2, 40) };
  });
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}
