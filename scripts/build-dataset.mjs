// Membangun src/data/dataset.json dari file Excel sumber. Pakai: node scripts/build-dataset.mjs <file.xlsx>
import * as XLSX from 'xlsx';
import fs from 'node:fs';
import { parseWorkbook } from '../src/lib/excelImport.js';

const file = process.argv[2];
if (!file) { console.error('Berikan path file .xlsx'); process.exit(1); }
const wb = XLSX.read(fs.readFileSync(file), { type: 'buffer', cellDates: true });
const { data, warnings } = parseWorkbook(XLSX, wb);
const dataset = { meta: { simulasi: true, sumber: file.split('/').pop(), dibuat: new Date().toISOString().slice(0, 10) }, ...data };
fs.writeFileSync(new URL('../src/data/dataset.json', import.meta.url), JSON.stringify(dataset));
console.log('Dataset ditulis. Baris:', Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])));
if (warnings.length) console.log('Peringatan:\n- ' + warnings.join('\n- '));
