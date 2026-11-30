'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const defaults = () => ({
  settings: {
    company: { name: 'Mi Empresa', legalName: '', taxId: '', address: '', phone: '', email: '', web: '', logo: '' },
    brand: {
      title: 'COTIZACIÓN',
      primary: '#1f4e79',
      accent: '#e8a317',
      font: 'Helvetica',
      layout: 'banda',
      pageSize: 'A4',
      currency: 'USD',
      locale: 'es-PR',
      taxLabel: 'IVU',
      taxRate: 11.5,
      prefix: 'COT',
      nextNumber: 1,
      validityDays: 30,
      terms: 'Precios sujetos a cambio sin previo aviso fuera del periodo de validez.\nForma de pago: 50% al aceptar y 50% contra entrega.',
      footer: 'Gracias por su preferencia.',
      showSignature: true,
    },
  },
  clients: [],
  quotes: [],
});

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, extra) {
  if (!isObj(extra)) return base;
  for (const k of Object.keys(base)) {
    if (isObj(base[k])) merge(base[k], extra[k]);
    else if (extra[k] !== undefined && typeof extra[k] === typeof base[k]) base[k] = extra[k];
    else if (Array.isArray(base[k]) && Array.isArray(extra[k])) base[k] = extra[k];
  }
  return base;
}

class Store {
  constructor(dir) {
    this.file = path.join(dir, 'cotizaciones-data.json');
    this.data = this.load();
  }

  load() {
    try {
      return merge(defaults(), JSON.parse(fs.readFileSync(this.file, 'utf8')));
    } catch {
      return defaults();
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }

  replaceAll(data) {
    if (!isObj(data) || !Array.isArray(data.clients) || !Array.isArray(data.quotes)) {
      throw new Error('El archivo no es una copia de seguridad válida.');
    }
    this.data = merge(defaults(), data);
    this.save();
  }

  saveSettings(s) {
    this.data.settings = merge(defaults().settings, s);
    this.save();
  }

  saveClient(c) {
    const clean = {
      id: c.id || crypto.randomUUID(),
      name: String(c.name || '').trim(),
      contact: c.contact || '',
      taxId: c.taxId || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      city: c.city || '',
      notes: c.notes || '',
    };
    if (!clean.name) throw new Error('El nombre del cliente es obligatorio.');
    const i = this.data.clients.findIndex((x) => x.id === clean.id);
    if (i >= 0) this.data.clients[i] = clean;
    else this.data.clients.push(clean);
    this.save();
    return clean;
  }

  deleteClient(id) {
    this.data.clients = this.data.clients.filter((c) => c.id !== id);
    this.data.quotes = this.data.quotes.filter((q) => q.clientId !== id);
    this.save();
  }

  saveQuote(q) {
    const b = this.data.settings.brand;
    const clean = {
      id: q.id || crypto.randomUUID(),
      number: q.number || '',
      clientId: q.clientId || '',
      subject: q.subject || '',
      date: q.date || '',
      validUntil: q.validUntil || '',
      status: q.status || 'Borrador',
      taxRate: Number(q.taxRate) || 0,
      notes: q.notes || '',
      terms: q.terms || '',
      items: (q.items || []).map((i) => ({
        desc: String(i.desc || ''),
        unit: String(i.unit || ''),
        qty: Number(i.qty) || 0,
        price: Number(i.price) || 0,
        discount: Number(i.discount) || 0,
      })),
      createdAt: q.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!clean.clientId) throw new Error('Selecciona un cliente.');
    if (!clean.number) {
      clean.number = `${b.prefix}-${String(b.nextNumber).padStart(4, '0')}`;
      b.nextNumber += 1;
    }
    const i = this.data.quotes.findIndex((x) => x.id === clean.id);
    if (i >= 0) this.data.quotes[i] = clean;
    else this.data.quotes.push(clean);
    this.save();
    return clean;
  }

  duplicateQuote(id) {
    const src = this.data.quotes.find((q) => q.id === id);
    if (!src) throw new Error('Cotización no encontrada.');
    const copy = JSON.parse(JSON.stringify(src));
    delete copy.id;
    delete copy.createdAt;
    copy.number = '';
    copy.status = 'Borrador';
    copy.date = new Date().toISOString().slice(0, 10);
    return this.saveQuote(copy);
  }

  deleteQuote(id) {
    this.data.quotes = this.data.quotes.filter((q) => q.id !== id);
    this.save();
  }
}

module.exports = { Store };
