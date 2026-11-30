'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { BrowserWindow, nativeImage } = require('electron');
const { calc, quoteHtml, fmtDate } = require('./quote');

async function buildPdf(q, client, s, filePath) {
  const html = quoteHtml(q, client, s);
  // Se escribe a un archivo temporal para evitar el límite de tamaño de las URLs data:
  const tmp = path.join(os.tmpdir(), `cotizacion-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmp, html);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try {
    await win.loadFile(tmp);
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
    });
    fs.writeFileSync(filePath, pdf);
  } finally {
    win.destroy();
    fs.rmSync(tmp, { force: true });
  }
}

const argb = (hex) => 'FF' + hex.replace('#', '').toUpperCase();
const validHex = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d);

async function buildXlsx(q, client, s, filePath) {
  const ExcelJS = require('exceljs');
  const c = s.company;
  const b = s.brand;
  const t = calc(q);
  client = client || {};
  const primary = argb(validHex(b.primary, '#1f4e79'));
  const accent = argb(validHex(b.accent, '#e8a317'));
  const NUM = '#,##0.00';
  const grey = { style: 'thin', color: { argb: 'FFDDDDDD' } };

  const wb = new ExcelJS.Workbook();
  wb.creator = c.name;
  const ws = wb.addWorksheet('Cotización', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: b.pageSize === 'Letter' ? 1 : 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [{ width: 6 }, { width: 46 }, { width: 11 }, { width: 16 }, { width: 11 }, { width: 18 }];
  const LAST = 'F';

  // --- Encabezado ---
  for (let r = 1; r <= 4; r++) ws.getRow(r).height = 20;
  if (c.logo) {
    const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(c.logo);
    if (m) {
      try {
        const img = nativeImage.createFromDataURL(c.logo);
        const { width, height } = img.getSize();
        const h = 70;
        const w = Math.min(height ? (width / height) * h : h, 300);
        const id = wb.addImage({ base64: m[2], extension: m[1].toLowerCase().startsWith('j') ? 'jpeg' : 'png' });
        ws.addImage(id, { tl: { col: 0.1, row: 0.1 }, ext: { width: w, height: h } });
      } catch {
        /* logo inválido: se omite */
      }
    }
  }
  ws.mergeCells('D1:F1');
  Object.assign(ws.getCell('D1'), { value: b.title || 'COTIZACIÓN' });
  ws.getCell('D1').font = { name: 'Calibri', size: 20, bold: true, color: { argb: primary } };
  ws.getCell('D1').alignment = { horizontal: 'right', vertical: 'middle' };
  const metaRows = [
    [2, q.number || '', { bold: true, size: 12 }],
    [3, `Fecha: ${fmtDate(q.date)}`, {}],
    [4, `Válida hasta: ${fmtDate(q.validUntil)}`, {}],
  ];
  for (const [r, v, f] of metaRows) {
    ws.mergeCells(`D${r}:F${r}`);
    ws.getCell(`D${r}`).value = v;
    ws.getCell(`D${r}`).font = { name: 'Calibri', size: 11, ...f };
    ws.getCell(`D${r}`).alignment = { horizontal: 'right', vertical: 'middle' };
  }
  for (const col of 'ABCDEF') ws.getCell(`${col}5`).border = { top: { style: 'thick', color: { argb: accent } } };

  // --- De / Para ---
  let r = 6;
  ws.mergeCells(`A${r}:C${r}`);
  ws.mergeCells(`D${r}:F${r}`);
  ws.getCell(`A${r}`).value = 'DE';
  ws.getCell(`D${r}`).value = 'PARA';
  for (const a of [`A${r}`, `D${r}`]) ws.getCell(a).font = { bold: true, size: 9, color: { argb: primary } };
  const left = [c.name, c.legalName && c.legalName !== c.name ? c.legalName : '', c.taxId, c.address, c.phone, c.email, c.web].filter(Boolean);
  const right = [client.name || '—', client.contact, client.taxId, client.address, client.city, client.phone, client.email].filter(Boolean);
  const n = Math.max(left.length, right.length);
  for (let i = 0; i < n; i++) {
    r++;
    ws.mergeCells(`A${r}:C${r}`);
    ws.mergeCells(`D${r}:F${r}`);
    if (left[i]) ws.getCell(`A${r}`).value = left[i];
    if (right[i]) ws.getCell(`D${r}`).value = right[i];
    if (i === 0) {
      ws.getCell(`A${r}`).font = { bold: true, size: 12 };
      ws.getCell(`D${r}`).font = { bold: true, size: 12 };
    }
    ws.getCell(`D${r}`).alignment = { horizontal: 'left' };
  }
  r += 2;
  if (q.subject) {
    ws.mergeCells(`A${r}:${LAST}${r}`);
    ws.getCell(`A${r}`).value = `Asunto: ${q.subject}`;
    ws.getCell(`A${r}`).font = { bold: true, size: 11 };
    r += 2;
  }

  // --- Tabla de partidas ---
  const head = ['#', 'Descripción', 'Cantidad', `Precio unit. (${b.currency})`, 'Desc. %', `Importe (${b.currency})`];
  const hr = ws.getRow(r);
  hr.values = head;
  hr.height = 24;
  hr.eachCell((cell, col) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primary } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: col === 2 ? 'left' : col === 1 ? 'center' : 'right', wrapText: true };
  });
  const first = r + 1;
  (q.items || []).forEach((it, idx) => {
    r++;
    const row = ws.getRow(r);
    row.values = [idx + 1, it.desc, Number(it.qty) || 0, Number(it.price) || 0, Number(it.discount) || 0, null];
    ws.getCell(`F${r}`).value = { formula: `ROUND(C${r}*D${r}*(1-E${r}/100),2)`, result: t.lines[idx] };
    row.height = Math.max(18, 15 * Math.ceil(String(it.desc || '').length / 52 + (String(it.desc || '').split('\n').length - 1)));
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      if (col > 6) return;
      cell.border = { bottom: grey };
      cell.alignment = { vertical: 'top', wrapText: col === 2, horizontal: col === 1 ? 'center' : col === 2 ? 'left' : 'right' };
    });
    ws.getCell(`C${r}`).numFmt = '#,##0.##';
    ws.getCell(`D${r}`).numFmt = NUM;
    ws.getCell(`E${r}`).numFmt = '0.##';
    ws.getCell(`F${r}`).numFmt = NUM;
    ws.getCell(`F${r}`).font = { bold: true };
    if (it.unit) ws.getCell(`C${r}`).note = `Unidad: ${it.unit}`;
  });
  const last = Math.max(r, first);

  // --- Totales ---
  const tot = (label, val, formula, bold) => {
    r++;
    ws.mergeCells(`C${r}:E${r}`);
    ws.getCell(`C${r}`).value = label;
    ws.getCell(`C${r}`).alignment = { horizontal: 'right' };
    ws.getCell(`F${r}`).value = { formula, result: val };
    ws.getCell(`F${r}`).numFmt = NUM;
    ws.getCell(`C${r}`).font = ws.getCell(`F${r}`).font = { bold: !!bold, size: bold ? 12 : 11 };
    return r;
  };
  r++;
  const rs = tot('Subtotal', t.subtotal, `SUM(F${first}:F${last})`);
  const rt = tot(`${b.taxLabel || 'Impuesto'} (${Number(q.taxRate) || 0}%)`, t.tax, `ROUND(F${rs}*${Number(q.taxRate) || 0}/100,2)`);
  const rg = tot('TOTAL', t.total, `F${rs}+F${rt}`, true);
  for (const col of ['C', 'D', 'E', 'F']) {
    const cell = ws.getCell(`${col}${rg}`);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primary } };
    cell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  }
  ws.getRow(rg).height = 22;
  r += 2;

  // --- Notas / términos / pie ---
  const textBlock = (title, text) => {
    if (!text) return;
    ws.mergeCells(`A${r}:${LAST}${r}`);
    ws.getCell(`A${r}`).value = title.toUpperCase();
    ws.getCell(`A${r}`).font = { bold: true, size: 9, color: { argb: primary } };
    ws.getCell(`A${r}`).border = { bottom: { style: 'medium', color: { argb: accent } } };
    r++;
    ws.mergeCells(`A${r}:${LAST}${r}`);
    ws.getCell(`A${r}`).value = text;
    ws.getCell(`A${r}`).alignment = { wrapText: true, vertical: 'top' };
    const lines = String(text).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 95)), 0);
    ws.getRow(r).height = Math.max(16, lines * 14.5);
    r += 2;
  };
  textBlock('Notas', q.notes);
  textBlock('Términos y condiciones', q.terms);
  if (b.footer) {
    ws.mergeCells(`A${r}:${LAST}${r}`);
    ws.getCell(`A${r}`).value = b.footer;
    ws.getCell(`A${r}`).alignment = { horizontal: 'center', wrapText: true };
    ws.getCell(`A${r}`).font = { italic: true, color: { argb: 'FF555555' } };
  }

  await wb.xlsx.writeFile(filePath);
}

module.exports = { buildPdf, buildXlsx };
