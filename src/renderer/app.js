'use strict';

// ---------- utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const r2 = (n) => Math.round((Number(n) || 0) * 100 + Number.EPSILON) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, d) => {
  const [y, m, dd] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd + d)).toISOString().slice(0, 10);
};
const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const debounce = (fn, ms) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};
const STATUSES = ['Borrador', 'Enviada', 'Aceptada', 'Rechazada'];

let state = null;
let view = { name: 'quotes' };

function money(n) {
  const b = state.settings.brand;
  try {
    return new Intl.NumberFormat(b.locale, { style: 'currency', currency: b.currency }).format(Number(n) || 0);
  } catch {
    return (Number(n) || 0).toFixed(2);
  }
}

function calc(q) {
  const lines = (q.items || []).map((i) => r2((Number(i.qty) || 0) * (Number(i.price) || 0) * (1 - (Number(i.discount) || 0) / 100)));
  const subtotal = r2(lines.reduce((a, b) => a + b, 0));
  const tax = r2(subtotal * ((Number(q.taxRate) || 0) / 100));
  return { lines, subtotal, tax, total: r2(subtotal + tax) };
}

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 3500);
}

async function run(fn) {
  try {
    return await fn();
  } catch (e) {
    toast(e.message || String(e), true);
  }
}

const clientName = (id) => state.clients.find((c) => c.id === id)?.name || '(cliente eliminado)';

// ---------- navegación ----------
function go(v) {
  view = v;
  render();
}

function render() {
  $('#appName').textContent = state.settings.company.name || 'Cotizaciones';
  const section = view.name === 'editor' ? 'quotes' : view.name === 'client' ? 'clients' : view.name;
  $$('.sidebar nav button').forEach((b) => b.classList.toggle('active', b.dataset.nav === section));
  ({ quotes: renderQuotes, clients: renderClients, client: renderClientDetail, editor: renderEditor, settings: renderSettings }[view.name])();
}

$$('.sidebar nav button').forEach((b) => b.addEventListener('click', () => go({ name: b.dataset.nav })));

// ---------- exportar ----------
async function doExport(kind, id) {
  await run(async () => {
    const res = await (kind === 'pdf' ? api.exportPdf(id) : api.exportXlsx(id));
    if (res.canceled) return;
    toast(`Archivo guardado: ${res.path.split(/[\\/]/).pop()}`);
    api.reveal(res.path);
  });
}

// ---------- cotizaciones: listado ----------
function renderQuotes() {
  const v = $('#view');
  v.innerHTML = `
    <div class="head"><h1>Cotizaciones</h1>
      <div class="actions"><button class="primary" id="newQ">+ Nueva cotización</button></div></div>
    <div class="stats">${(() => {
      const sum = (st) => state.quotes.filter((q) => q.status === st).reduce((a, q) => a + calc(q).total, 0);
      const cnt = (st) => state.quotes.filter((q) => q.status === st).length;
      const card = (l, v, s, c) => `<div class="stat" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
      return (
        card('Total cotizado', money(state.quotes.reduce((a, q) => a + calc(q).total, 0)), `${state.quotes.length} cotizaciones`, 'var(--primary)') +
        card('Aceptado', money(sum('Aceptada')), `${cnt('Aceptada')} aceptadas`, 'var(--ok)') +
        card('En espera', money(sum('Enviada')), `${cnt('Enviada')} enviadas`, 'var(--accent)') +
        card('Borradores', cnt('Borrador'), 'por terminar', 'var(--muted)')
      );
    })()}</div>
    <div class="card"><div class="row" style="margin-bottom:12px">
      <input id="qSearch" placeholder="Buscar por número, cliente o asunto…" style="max-width:360px">
      <select id="qStatus" style="max-width:180px"><option value="">Todos los estados</option>${STATUSES.map((s) => `<option>${s}</option>`).join('')}</select>
    </div><div id="qTable"></div></div>`;
  $('#newQ').onclick = () => openEditor();
  const draw = () => {
    const term = $('#qSearch').value.toLowerCase();
    const st = $('#qStatus').value;
    const list = state.quotes
      .filter((q) => (!st || q.status === st) && `${q.number} ${clientName(q.clientId)} ${q.subject}`.toLowerCase().includes(term))
      .sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
    $('#qTable').innerHTML = quotesTable(list, true);
  };
  $('#qSearch').oninput = draw;
  $('#qStatus').onchange = draw;
  draw();
}

function quotesTable(list, showClient) {
  if (!list.length) return '<div class="empty">No hay cotizaciones todavía.</div>';
  return `<table class="list"><thead><tr><th>Número</th>${showClient ? '<th>Cliente</th>' : ''}<th>Asunto</th><th>Fecha</th><th>Estado</th><th class="right">Total</th><th></th></tr></thead><tbody>
    ${list
      .map(
        (q) => `<tr class="click" data-edit="${q.id}"><td class="strong">${esc(q.number)}</td>
      ${showClient ? `<td>${esc(clientName(q.clientId))}</td>` : ''}<td>${esc(q.subject)}</td><td>${fmtDate(q.date)}</td>
      <td><span class="badge ${q.status}">${q.status}</span></td><td class="right strong">${money(calc(q).total)}</td>
      <td class="right nowrap"><button class="small" data-pdf="${q.id}">PDF</button> <button class="small" data-xlsx="${q.id}">Excel</button>
      <button class="small" data-dup="${q.id}" title="Duplicar">Duplicar</button> <button class="small danger" data-delq="${q.id}">Eliminar</button></td></tr>`
      )
      .join('')}</tbody></table>`;
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-pdf],[data-xlsx],[data-dup],[data-delq],[data-edit]');
  if (!t) return;
  const d = t.dataset;
  if (d.pdf) return void doExport('pdf', d.pdf);
  if (d.xlsx) return void doExport('xlsx', d.xlsx);
  if (d.dup)
    return void run(async () => {
      const r = await api.duplicateQuote(d.dup);
      state = r.state;
      toast(`Duplicada como ${r.quote.number}`);
      render();
    });
  if (d.delq)
    return void run(async () => {
      const q = state.quotes.find((x) => x.id === d.delq);
      if (!confirm(`¿Eliminar la cotización ${q.number}? Esta acción no se puede deshacer.`)) return;
      state = await api.deleteQuote(d.delq);
      render();
    });
  if (d.edit) openEditor(d.edit);
});

// ---------- editor de cotización ----------
function newQuote(clientId = '') {
  const b = state.settings.brand;
  return {
    id: '',
    number: '',
    clientId,
    subject: '',
    date: today(),
    validUntil: addDays(today(), b.validityDays || 30),
    status: 'Borrador',
    taxRate: b.taxRate,
    notes: '',
    terms: b.terms,
    items: [{ desc: '', unit: '', qty: 1, price: 0, discount: 0 }],
  };
}

function openEditor(id, clientId) {
  const q = id ? clone(state.quotes.find((x) => x.id === id)) : newQuote(clientId);
  go({ name: 'editor', q, back: view.name === 'client' ? view : { name: 'quotes' } });
}

function renderEditor() {
  const q = view.q;
  $('#view').innerHTML = `
    <div class="head"><h1>${q.number ? esc(q.number) : 'Nueva cotización'}</h1>
      <div class="actions"><button id="back">← Volver</button><button id="pdf">Exportar PDF</button><button id="xlsx">Exportar Excel</button>
      <button class="primary" id="save">Guardar</button></div></div>
    <div class="split"><div>
      <div class="card"><div class="grid">
        <div class="span2"><label>Cliente</label><div class="row"><select id="f-client" style="flex:1"></select><button id="newClient" type="button">+ Nuevo</button></div></div>
        <div><label>Estado</label><select data-f="status">${STATUSES.map((s) => `<option ${s === q.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label>Fecha</label><input type="date" data-f="date" value="${q.date}"></div>
        <div><label>Válida hasta</label><input type="date" data-f="validUntil" value="${q.validUntil}"></div>
        <div class="span2"><label>Asunto / proyecto</label><input data-f="subject" value="${esc(q.subject)}"></div>
      </div></div>
      <div class="card"><h2>Partidas</h2>
        <table class="items-edit"><thead><tr><th style="width:34%">Descripción</th><th>Unidad</th><th>Cant.</th><th>Precio</th><th>Desc. %</th><th class="right">Importe</th><th></th></tr></thead><tbody id="items"></tbody></table>
        <button id="addItem" type="button">+ Agregar partida</button>
        <div class="totals-box" style="margin-top:14px">
          <div><span>Subtotal</span><span id="t-sub"></span></div>
          <div><span>${esc(state.settings.brand.taxLabel)} <input data-f="taxRate" type="number" step="0.01" min="0" value="${q.taxRate}" style="width:70px;display:inline;padding:3px 6px"> %</span><span id="t-tax"></span></div>
          <div class="grand"><span>Total</span><span id="t-total"></span></div>
        </div>
      </div>
      <div class="card"><div class="grid"><div class="span2"><label>Notas</label><textarea data-f="notes">${esc(q.notes)}</textarea></div>
        <div class="span2"><label>Términos y condiciones</label><textarea data-f="terms" rows="4">${esc(q.terms)}</textarea></div></div></div>
    </div>
    <div class="preview" id="pv"><div id="pvBox"></div></div></div>`;

  const fillClients = (sel) => {
    $('#f-client').innerHTML =
      `<option value="">— Selecciona —</option>` +
      state.clients
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`)
        .join('');
  };
  fillClients(q.clientId);
  $('#f-client').onchange = (e) => {
    q.clientId = e.target.value;
    refreshPreview();
  };
  $('#newClient').onclick = () =>
    clientModal(null, (c) => {
      q.clientId = c.id;
      fillClients(c.id);
      refreshPreview();
    });

  const drawItems = () => {
    $('#items').innerHTML = q.items
      .map(
        (it, i) => `<tr data-i="${i}">
      <td><textarea data-k="desc" placeholder="Descripción">${esc(it.desc)}</textarea></td>
      <td><input data-k="unit" value="${esc(it.unit)}" style="width:70px" placeholder="pza"></td>
      <td><input data-k="qty" type="number" step="any" min="0" value="${it.qty}" style="width:70px"></td>
      <td><input data-k="price" type="number" step="any" min="0" value="${it.price}" style="width:95px"></td>
      <td><input data-k="discount" type="number" step="any" min="0" max="100" value="${it.discount}" style="width:62px"></td>
      <td class="right strong" data-line style="padding-top:9px;white-space:nowrap"></td>
      <td><button class="small danger" data-rm="${i}" type="button" title="Quitar">✕</button></td></tr>`
      )
      .join('');
    $$('#items textarea').forEach(grow);
    updateTotals();
  };
  const grow = (t) => {
    t.style.height = 'auto';
    t.style.height = Math.max(36, t.scrollHeight + 2) + 'px';
  };
  const updateTotals = () => {
    const t = calc(q);
    $$('#items [data-line]').forEach((el, i) => (el.textContent = money(t.lines[i])));
    $$('#items textarea').forEach(grow);
    $('#t-sub').textContent = money(t.subtotal);
    $('#t-tax').textContent = money(t.tax);
    $('#t-total').textContent = money(t.total);
  };
  drawItems();

  const refreshPreview = debounce(async () => {
    const client = state.clients.find((c) => c.id === q.clientId);
    const html = await run(() => api.renderHtml({ quote: q, client }));
    if (html) showPreview($('#pvBox'), html, state.settings.brand.pageSize);
  }, 250);

  $('#items').addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    const i = +e.target.closest('tr').dataset.i;
    q.items[i][k] = ['desc', 'unit'].includes(k) ? e.target.value : parseFloat(e.target.value) || 0;
    if (k === 'desc') grow(e.target);
    updateTotals();
    refreshPreview();
  });
  $('#items').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    q.items.splice(+b.dataset.rm, 1);
    if (!q.items.length) q.items.push({ desc: '', unit: '', qty: 1, price: 0, discount: 0 });
    drawItems();
    refreshPreview();
  });
  $('#addItem').onclick = () => {
    q.items.push({ desc: '', unit: '', qty: 1, price: 0, discount: 0 });
    drawItems();
    refreshPreview();
    $$('#items textarea').pop()?.focus();
  };
  $$('[data-f]').forEach((el) =>
    el.addEventListener('input', () => {
      q[el.dataset.f] = el.type === 'number' ? parseFloat(el.value) || 0 : el.value;
      updateTotals();
      refreshPreview();
    })
  );

  const persist = () =>
    run(async () => {
      if (!q.clientId) throw new Error('Selecciona un cliente antes de guardar.');
      const r = await api.saveQuote(q);
      state = r.state;
      Object.assign(q, r.quote);
      $('h1').textContent = q.number;
      return r.quote;
    });
  $('#save').onclick = async () => {
    if (await persist()) toast('Cotización guardada');
  };
  $('#pdf').onclick = async () => (await persist()) && doExport('pdf', q.id);
  $('#xlsx').onclick = async () => (await persist()) && doExport('xlsx', q.id);
  $('#back').onclick = () => go(view.back);
  refreshPreview();
}

// Muestra el HTML en un iframe escalado al ancho disponible
function showPreview(box, html, pageSize) {
  const w = pageSize === 'Letter' ? 816 : 794;
  const avail = Math.max(300, box.parentElement.clientWidth - 18);
  const scale = Math.min(1, avail / w);
  let wrap = box.firstElementChild;
  if (!wrap) {
    box.innerHTML = '<div class="pv-wrap" style="overflow:hidden"><iframe sandbox="allow-same-origin" scrolling="no"></iframe></div>';
    wrap = box.firstElementChild;
  }
  const f = wrap.firstElementChild;
  f.style.width = w + 'px';
  f.style.transform = `scale(${scale})`;
  f.onload = () => {
    const h = f.contentDocument.documentElement.scrollHeight;
    f.style.height = h + 'px';
    wrap.style.height = h * scale + 'px';
  };
  f.srcdoc = html;
}

// ---------- clientes ----------
function renderClients() {
  $('#view').innerHTML = `
    <div class="head"><h1>Clientes</h1><div class="actions"><button class="primary" id="newC">+ Nuevo cliente</button></div></div>
    <div class="card"><input id="cSearch" placeholder="Buscar cliente…" style="max-width:360px;margin-bottom:12px"><div id="cTable"></div></div>`;
  $('#newC').onclick = () => clientModal(null, () => render());
  const draw = () => {
    const term = $('#cSearch').value.toLowerCase();
    const list = state.clients
      .filter((c) => `${c.name} ${c.contact} ${c.email} ${c.taxId}`.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
    $('#cTable').innerHTML = list.length
      ? `<table class="list"><thead><tr><th>Cliente</th><th>Contacto</th><th>Correo</th><th>Teléfono</th><th class="right">Cotizaciones</th></tr></thead><tbody>
      ${list
        .map(
          (c) => `<tr class="click" data-client="${c.id}"><td class="strong">${esc(c.name)}</td><td>${esc(c.contact)}</td><td>${esc(c.email)}</td><td>${esc(c.phone)}</td>
        <td class="right">${state.quotes.filter((q) => q.clientId === c.id).length}</td></tr>`
        )
        .join('')}</tbody></table>`
      : '<div class="empty">No hay clientes. Agrega el primero con “Nuevo cliente”.</div>';
    $$('[data-client]').forEach((tr) => (tr.onclick = () => go({ name: 'client', id: tr.dataset.client })));
  };
  $('#cSearch').oninput = draw;
  draw();
}

function renderClientDetail() {
  const c = state.clients.find((x) => x.id === view.id);
  if (!c) return go({ name: 'clients' });
  const qs = state.quotes.filter((q) => q.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  const accepted = qs.filter((q) => q.status === 'Aceptada').reduce((s, q) => s + calc(q).total, 0);
  $('#view').innerHTML = `
    <div class="head"><h1>${esc(c.name)}</h1><div class="actions"><button id="back">← Clientes</button><button id="edit">Editar</button>
      <button class="danger" id="del">Eliminar</button><button class="primary" id="newQ">+ Nueva cotización</button></div></div>
    <div class="card"><div class="kv">
      ${[['Contacto', c.contact], ['ID fiscal', c.taxId], ['Correo', c.email], ['Teléfono', c.phone], ['Dirección', [c.address, c.city].filter(Boolean).join(', ')], ['Notas', c.notes]]
        .filter(([, v]) => v)
        .map(([k, v]) => `<span class="muted">${k}</span><span>${esc(v)}</span>`)
        .join('')}</div></div>
    <div class="card"><div class="head" style="margin-bottom:8px"><h2 style="margin:0">Cotizaciones (${qs.length})</h2>
      <span class="muted">Aceptadas: <b>${money(accepted)}</b></span></div>${quotesTable(qs, false)}</div>`;
  $('#back').onclick = () => go({ name: 'clients' });
  $('#edit').onclick = () => clientModal(c, () => render());
  $('#newQ').onclick = () => openEditor(null, c.id);
  $('#del').onclick = () =>
    run(async () => {
      const n = qs.length;
      if (!confirm(`¿Eliminar a ${c.name}${n ? ` y sus ${n} cotizaciones` : ''}? Esta acción no se puede deshacer.`)) return;
      state = await api.deleteClient(c.id);
      go({ name: 'clients' });
    });
}

function clientModal(c, done) {
  const m = $('#modal');
  const f = (k, label, extra = '') => `<div ${extra}><label>${label}</label><input name="${k}" value="${esc(c?.[k])}"></div>`;
  m.innerHTML = `<form method="dialog" id="cf"><h2>${c ? 'Editar' : 'Nuevo'} cliente</h2>
    <div class="grid">${f('name', 'Nombre / empresa *', 'class="span2"')}${f('contact', 'Persona de contacto')}${f('taxId', 'ID fiscal (EIN, núm. de comerciante…)')}
    ${f('email', 'Correo')}${f('phone', 'Teléfono')}${f('address', 'Dirección', 'class="span2"')}${f('city', 'Ciudad / país')}
    <div class="span2"><label>Notas internas</label><textarea name="notes">${esc(c?.notes)}</textarea></div></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button type="button" id="cx">Cancelar</button><button class="primary" type="submit">Guardar</button></div></form>`;
  m.showModal();
  $('#cx').onclick = () => m.close();
  $('#cf').onsubmit = (e) => {
    e.preventDefault();
    run(async () => {
      const data = Object.fromEntries(new FormData(e.target));
      const r = await api.saveClient({ ...(c || {}), ...data });
      state = r.state;
      m.close();
      toast('Cliente guardado');
      done(r.client);
    });
  };
}

// ---------- marca y ajustes ----------
function renderSettings() {
  const s = clone(state.settings);
  const inp = (path, label, type = 'text', extra = '') => {
    const val = path.split('.').reduce((o, k) => o[k], s);
    return `<div ${extra}><label>${label}</label><input type="${type}" data-path="${path}" ${type === 'number' ? 'step="any"' : ''} value="${esc(val)}"></div>`;
  };
  const sel = (path, label, opts) => {
    const val = path.split('.').reduce((o, k) => o[k], s);
    return `<div><label>${label}</label><select data-path="${path}">${opts
      .map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${l}</option>`)
      .join('')}</select></div>`;
  };
  $('#view').innerHTML = `
    <div class="head"><h1>Marca y ajustes</h1><div class="actions"><button class="primary" id="save">Guardar cambios</button></div></div>
    <div class="split"><div>
      <div class="card"><h2>Datos de la empresa</h2><div class="grid">
        ${inp('company.name', 'Nombre comercial', 'text', 'class="span2"')}${inp('company.legalName', 'Razón social')}${inp('company.taxId', 'ID fiscal')}
        ${inp('company.address', 'Dirección', 'text', 'class="span2"')}${inp('company.phone', 'Teléfono')}${inp('company.email', 'Correo')}${inp('company.web', 'Sitio web')}</div></div>
      <div class="card"><h2>Identidad visual</h2><div class="grid">
        <div class="span2"><label>Logotipo (PNG o JPG; el Excel solo admite estos formatos)</label>
          <div class="row"><img class="logo-prev" id="logoPrev" alt="" ${s.company.logo ? `src="${esc(s.company.logo)}"` : 'hidden'}>
          <input type="file" id="logoFile" accept="image/png,image/jpeg" style="display:none">
          <button id="logoBtn" type="button">Subir logotipo</button><button id="logoRm" class="danger" type="button">Quitar</button></div></div>
        <div><label>Color principal</label><input type="color" data-path="brand.primary" value="${s.brand.primary}"></div>
        <div><label>Color de acento</label><input type="color" data-path="brand.accent" value="${s.brand.accent}"></div>
        ${sel('brand.layout', 'Diseño del encabezado', [['banda', 'Banda de color'], ['minimal', 'Minimalista']])}
        ${sel('brand.font', 'Tipografía', [['Helvetica', 'Helvetica / Arial'], ['Georgia', 'Georgia'], ['Times', 'Times'], ['Verdana', 'Verdana'], ['Trebuchet', 'Trebuchet']])}
        ${inp('brand.title', 'Título del documento')}${sel('brand.pageSize', 'Tamaño de página', [['A4', 'A4'], ['Letter', 'Carta (Letter)']])}
        ${inp('brand.footer', 'Texto de pie de página', 'text', 'class="span2"')}
        <div><label><input type="checkbox" data-path="brand.showSignature" ${s.brand.showSignature ? 'checked' : ''}> Mostrar firmas</label></div>
      </div></div>
      <div class="card"><h2>Numeración, moneda e impuestos</h2><div class="grid">
        ${inp('brand.prefix', 'Prefijo del número')}${inp('brand.nextNumber', 'Siguiente número', 'number')}
        ${inp('brand.currency', 'Moneda (código ISO: USD, EUR…)')}
        ${sel('brand.locale', 'Formato numérico', [['es-PR', '1,234.56 (Puerto Rico, USA)'], ['es-MX', '1,234.56 (México)'], ['es-ES', '1.234,56 (España)'], ['es-AR', '1.234,56 (Argentina)'], ['es-CO', '1.234,56 (Colombia)'], ['es-CL', '1.234,56 (Chile)'], ['es-PE', '1,234.56 (Perú)'], ['en-US', '1,234.56 (inglés)']])}
        ${inp('brand.taxLabel', 'Nombre del impuesto (IVU, IVA…)')}${inp('brand.taxRate', 'Impuesto por defecto (%)', 'number')}
        ${inp('brand.validityDays', 'Vigencia por defecto (días)', 'number')}
        <div class="span2"><label>Términos y condiciones por defecto</label><textarea data-path="brand.terms" rows="4">${esc(s.brand.terms)}</textarea></div></div></div>
      <div class="card"><h2>Copia de seguridad</h2><p class="muted" style="margin-top:0">Guarda todos tus clientes, cotizaciones y ajustes en un archivo, o restáuralos en otro equipo.</p>
        <div class="row"><button id="bkExp" type="button">Exportar copia</button><button id="bkImp" type="button" class="danger">Restaurar copia…</button></div></div>
    </div>
    <div class="preview" id="pv"><div id="pvBox"></div></div></div>`;

  const setPath = (path, v) => {
    const ks = path.split('.');
    const last = ks.pop();
    ks.reduce((o, k) => o[k], s)[last] = v;
  };
  const sample = () => {
    const c = state.clients[0] || { name: 'Cliente de ejemplo S.A.', contact: 'Ana Pérez', email: 'ana@ejemplo.com', address: 'Calle 123' };
    return {
      client: c,
      quote: {
        number: `${s.brand.prefix}-${String(s.brand.nextNumber).padStart(4, '0')}`,
        subject: 'Proyecto de ejemplo',
        date: today(),
        validUntil: addDays(today(), Number(s.brand.validityDays) || 30),
        taxRate: s.brand.taxRate,
        notes: 'Esta es una vista previa con datos de ejemplo.',
        terms: s.brand.terms,
        items: [
          { desc: 'Servicio de consultoría', unit: 'hr', qty: 10, price: 850, discount: 0 },
          { desc: 'Licencia anual de software', unit: 'pza', qty: 2, price: 1200, discount: 10 },
        ],
      },
    };
  };
  const refresh = debounce(async () => {
    const { quote, client } = sample();
    const html = await run(() => api.renderHtml({ quote, client, settings: s }));
    if (html) showPreview($('#pvBox'), html, s.brand.pageSize);
  }, 250);

  $$('[data-path]').forEach((el) => {
    const h = () => {
      const isNum = el.type === 'number';
      setPath(el.dataset.path, el.type === 'checkbox' ? el.checked : isNum ? parseFloat(el.value) || 0 : el.value);
      refresh();
    };
    el.addEventListener('input', h);
    el.addEventListener('change', h);
  });

  $('#logoBtn').onclick = () => $('#logoFile').click();
  $('#logoRm').onclick = () => {
    s.company.logo = '';
    $('#logoPrev').hidden = true;
    refresh();
  };
  $('#logoFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.readAsDataURL(file);
    });
    // Reduce el tamaño del logo para mantener ligero el archivo de datos
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 600 / img.width, 300 / img.height);
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k);
      cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      s.company.logo = cv.toDataURL('image/png');
      $('#logoPrev').src = s.company.logo;
      $('#logoPrev').hidden = false;
      refresh();
    };
    img.onerror = () => toast('No se pudo leer la imagen', true);
    img.src = url;
  };

  $('#save').onclick = () =>
    run(async () => {
      state = await api.saveSettings(s);
      toast('Ajustes guardados');
      $('#appName').textContent = state.settings.company.name;
    });
  $('#bkExp').onclick = () =>
    run(async () => {
      const r = await api.exportBackup();
      if (!r.canceled) toast('Copia guardada en ' + r.path);
    });
  $('#bkImp').onclick = () =>
    run(async () => {
      if (!confirm('Restaurar reemplazará TODOS los datos actuales. ¿Continuar?')) return;
      const r = await api.importBackup();
      if (r.canceled) return;
      state = r.state;
      toast('Copia restaurada');
      render();
    });
  refresh();
}

// ---------- inicio ----------
(async () => {
  state = await run(() => api.getState());
  if (state) render();
})();
