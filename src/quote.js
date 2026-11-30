'use strict';
// Lógica compartida: cálculos, formato y plantilla HTML de la cotización
// (usada tanto para la vista previa como para generar el PDF).

const FONTS = {
  Helvetica: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  Georgia: 'Georgia, "Times New Roman", serif',
  Times: '"Times New Roman", Times, serif',
  Verdana: 'Verdana, Geneva, sans-serif',
  Trebuchet: '"Trebuchet MS", Tahoma, sans-serif',
};

const r2 = (n) => Math.round((Number(n) || 0) * 100 + Number.EPSILON) / 100;

function calc(q) {
  const lines = (q.items || []).map((i) => {
    const gross = (Number(i.qty) || 0) * (Number(i.price) || 0);
    return r2(gross * (1 - (Number(i.discount) || 0) / 100));
  });
  const subtotal = r2(lines.reduce((a, b) => a + b, 0));
  const tax = r2(subtotal * ((Number(q.taxRate) || 0) / 100));
  return { lines, subtotal, tax, total: r2(subtotal + tax) };
}

function makeMoney(s) {
  const b = s.brand;
  let f;
  try {
    f = new Intl.NumberFormat(b.locale, { style: 'currency', currency: b.currency });
  } catch {
    f = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return (n) => f.format(Number(n) || 0);
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const nl2br = (s) => esc(s).replace(/\r?\n/g, '<br>');

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

const safeColor = (c, fallback) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : fallback);

function quoteHtml(q, client, s) {
  const c = s.company;
  const b = s.brand;
  const t = calc(q);
  const money = makeMoney(s);
  const primary = safeColor(b.primary, '#1f4e79');
  const accent = safeColor(b.accent, '#e8a317');
  const font = FONTS[b.font] || FONTS.Helvetica;
  const minimal = b.layout === 'minimal';
  const pageW = b.pageSize === 'Letter' ? '215.9mm' : '210mm';
  client = client || {};

  const companyLines = [c.legalName && c.legalName !== c.name ? c.legalName : '', c.taxId, c.address, c.phone, c.email, c.web]
    .filter(Boolean)
    .map((l) => `<div>${esc(l)}</div>`)
    .join('');
  const clientLines = [client.contact, client.taxId, client.address, client.city, client.phone, client.email]
    .filter(Boolean)
    .map((l) => `<div>${esc(l)}</div>`)
    .join('');

  const logo = c.logo ? `<img class="logo" src="${esc(c.logo)}" alt="">` : '';
  const brandBlock = `<div class="brand">${logo ? `<div class="logo-wrap">${logo}</div>` : ''}<div class="company-name">${esc(c.name)}</div></div>`;
  const titleBlock = `<div class="title-block"><div class="doc-title">${esc(b.title || 'COTIZACIÓN')}</div>
      <div class="doc-number">${esc(q.number || '')}</div></div>`;

  const rows = (q.items || [])
    .map(
      (i, n) => `<tr>
      <td class="c">${n + 1}</td>
      <td>${nl2br(i.desc)}</td>
      <td class="r">${esc(Number(i.qty) || 0)}${i.unit ? ' <span class="muted">' + esc(i.unit) + '</span>' : ''}</td>
      <td class="r">${money(i.price)}</td>
      <td class="r">${Number(i.discount) ? esc(Number(i.discount)) + '%' : '—'}</td>
      <td class="r strong">${money(t.lines[n])}</td></tr>`
    )
    .join('');

  const taxRow = `<tr><td>${esc(b.taxLabel || 'Impuesto')} (${esc(Number(q.taxRate) || 0)}%)</td><td class="r">${money(t.tax)}</td></tr>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(q.number || 'Cotización')}</title>
<style>
@page{size:${b.pageSize === 'Letter' ? 'Letter' : 'A4'};margin:12mm}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:${font};color:#222;font-size:10pt;line-height:1.4}
@media screen{body{width:${pageW};padding:12mm;margin:0 auto;background:#fff}}
.muted{color:#777}.strong{font-weight:700}.r{text-align:right}.c{text-align:center}
.header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:7mm 8mm;
  ${minimal ? `border-bottom:3px solid ${accent};padding-left:0;padding-right:0;` : `background:${primary};color:#fff;border-radius:6px;border-bottom:4px solid ${accent};`}}
.brand{display:flex;align-items:center;gap:12px;min-width:0}
.logo-wrap{${minimal ? '' : 'background:#fff;border-radius:5px;padding:5px 8px;'}display:flex;align-items:center}
.logo{max-height:18mm;max-width:50mm;display:block}
.company-name{font-size:15pt;font-weight:700;color:${minimal ? primary : '#fff'}}
.title-block{text-align:right}
.doc-title{font-size:19pt;font-weight:700;letter-spacing:1px;color:${minimal ? primary : '#fff'}}
.doc-number{font-size:11pt;color:${minimal ? '#555' : 'rgba(255,255,255,.9)'}}
.meta{display:flex;gap:10mm;margin:6mm 0 4mm;padding:3mm 0;border-bottom:1px solid #ddd}
.meta div span{display:block;font-size:8pt;text-transform:uppercase;letter-spacing:.5px;color:#777}
.meta div b{font-size:10.5pt}
.parties{display:flex;gap:10mm;margin-bottom:6mm}
.parties>div{flex:1}
.label{font-size:8pt;text-transform:uppercase;letter-spacing:.8px;font-weight:700;color:${primary};border-bottom:2px solid ${accent};padding-bottom:1mm;margin-bottom:2mm}
.party-name{font-weight:700;font-size:11pt;margin-bottom:1mm}
.subject{margin:0 0 4mm;font-size:11pt}
table.items{width:100%;border-collapse:collapse;margin-bottom:4mm}
table.items thead{display:table-header-group}
table.items th{background:${minimal ? '#f3f4f6' : primary};color:${minimal ? primary : '#fff'};font-size:8.5pt;text-transform:uppercase;letter-spacing:.4px;padding:2.4mm 2mm;text-align:left;${minimal ? `border-bottom:2px solid ${primary};` : ''}}
table.items th.r{text-align:right}table.items th.c{text-align:center}
table.items td{padding:2.4mm 2mm;border-bottom:1px solid #e3e3e3;vertical-align:top}
table.items tr{page-break-inside:avoid}
.totals{display:flex;justify-content:flex-end;page-break-inside:avoid;margin-bottom:6mm}
.totals table{width:78mm;border-collapse:collapse}
.totals td{padding:1.8mm 2mm}
.totals tr.grand td{background:${primary};color:#fff;font-weight:700;font-size:12pt;padding:2.6mm 2mm}
.block{margin-bottom:5mm;page-break-inside:avoid}
.block p{margin:0;font-size:9pt;color:#444}
.sign{display:flex;gap:20mm;margin:16mm 0 4mm;page-break-inside:avoid}
.sign div{flex:1;border-top:1px solid #555;padding-top:1.5mm;text-align:center;font-size:8.5pt;color:#555}
.footer{margin-top:6mm;padding-top:3mm;border-top:2px solid ${accent};text-align:center;font-size:9pt;color:#555}
</style></head><body>
<div class="header">${brandBlock}${titleBlock}</div>
<div class="meta">
  <div><span>Fecha</span><b>${esc(fmtDate(q.date))}</b></div>
  <div><span>Válida hasta</span><b>${esc(fmtDate(q.validUntil))}</b></div>
  <div><span>Moneda</span><b>${esc(b.currency)}</b></div>
</div>
<div class="parties">
  <div><div class="label">De</div><div class="party-name">${esc(c.name)}</div>${companyLines}</div>
  <div><div class="label">Para</div><div class="party-name">${esc(client.name || '—')}</div>${clientLines}</div>
</div>
${q.subject ? `<p class="subject"><b>Asunto:</b> ${esc(q.subject)}</p>` : ''}
<table class="items"><thead><tr>
  <th class="c" style="width:8mm">#</th><th>Descripción</th><th class="r" style="width:22mm">Cant.</th>
  <th class="r" style="width:28mm">Precio unit.</th><th class="r" style="width:16mm">Desc.</th><th class="r" style="width:30mm">Importe</th>
</tr></thead><tbody>${rows}</tbody></table>
<div class="totals"><table>
  <tr><td>Subtotal</td><td class="r">${money(t.subtotal)}</td></tr>
  ${taxRow}
  <tr class="grand"><td>TOTAL</td><td class="r">${money(t.total)}</td></tr>
</table></div>
${q.notes ? `<div class="block"><div class="label">Notas</div><p>${nl2br(q.notes)}</p></div>` : ''}
${q.terms ? `<div class="block"><div class="label">Términos y condiciones</div><p>${nl2br(q.terms)}</p></div>` : ''}
${b.showSignature ? `<div class="sign"><div>Elaborado por</div><div>Aceptado por el cliente</div></div>` : ''}
${b.footer ? `<div class="footer">${nl2br(b.footer)}</div>` : ''}
</body></html>`;
}

module.exports = { calc, makeMoney, quoteHtml, fmtDate, FONTS, r2 };
