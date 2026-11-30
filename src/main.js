'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { Store } = require('./store');
const { quoteHtml } = require('./quote');
const { buildPdf, buildXlsx } = require('./exporters');

let store;
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1100,
    minHeight: 650,
    title: 'Cotizaciones',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

const state = () => store.data;
const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 60);

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });
}

function lookup(quoteId) {
  const q = store.data.quotes.find((x) => x.id === quoteId);
  if (!q) throw new Error('Cotización no encontrada.');
  const client = store.data.clients.find((c) => c.id === q.clientId);
  return { q, client };
}

async function exportFile(quoteId, kind) {
  const { q, client } = lookup(quoteId);
  const ext = kind === 'pdf' ? 'pdf' : 'xlsx';
  const defaultPath = path.join(
    app.getPath('documents'),
    `${safeName(q.number)}${client ? '-' + safeName(client.name) : ''}.${ext}`
  );
  // Modo demostración (COT_DEMO_DIR): guarda sin abrir el cuadro de diálogo del sistema
  const res = process.env.COT_DEMO_DIR
    ? { filePath: path.join(process.env.COT_DEMO_DIR, path.basename(defaultPath)) }
    : await dialog.showSaveDialog(win, {
        title: kind === 'pdf' ? 'Exportar a PDF' : 'Exportar a Excel',
        defaultPath,
        filters: [{ name: kind === 'pdf' ? 'PDF' : 'Excel', extensions: [ext] }],
      });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.mkdirSync(path.dirname(res.filePath), { recursive: true });
  const s = store.data.settings;
  if (kind === 'pdf') await buildPdf(q, client, s, res.filePath);
  else await buildXlsx(q, client, s, res.filePath);
  return { path: res.filePath };
}

function registerIpc() {
  handle('state:get', () => state());
  handle('settings:save', (s) => (store.saveSettings(s), state()));
  handle('client:save', (c) => ({ client: store.saveClient(c), state: state() }));
  handle('client:delete', (id) => (store.deleteClient(id), state()));
  handle('quote:save', (q) => ({ quote: store.saveQuote(q), state: state() }));
  handle('quote:delete', (id) => (store.deleteQuote(id), state()));
  handle('quote:duplicate', (id) => ({ quote: store.duplicateQuote(id), state: state() }));
  handle('quote:html', ({ quote, client, settings }) => quoteHtml(quote, client, settings || store.data.settings));
  handle('export:pdf', (id) => exportFile(id, 'pdf'));
  handle('export:xlsx', (id) => exportFile(id, 'xlsx'));
  handle('reveal', (p) => (process.env.COT_DEMO ? undefined : shell.showItemInFolder(p)));

  handle('backup:export', async () => {
    const res = await dialog.showSaveDialog(win, {
      title: 'Guardar copia de seguridad',
      defaultPath: path.join(app.getPath('documents'), `cotizaciones-respaldo-${new Date().toISOString().slice(0, 10)}.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    fs.writeFileSync(res.filePath, JSON.stringify(store.data, null, 2));
    return { path: res.filePath };
  });

  handle('backup:import', async () => {
    const res = await dialog.showOpenDialog(win, {
      title: 'Restaurar copia de seguridad',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return { canceled: true };
    store.replaceAll(JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8')));
    return { state: state() };
  });

}

// Para el video de demostración se reutilizan los manejadores reales (COT_DEMO=1)
module.exports = { registerIpc, useStore: (s) => (store = s) };

if (!process.env.COT_DEMO) {
  app.whenReady().then(() => {
    store = new Store(app.getPath('userData'));
    registerIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
