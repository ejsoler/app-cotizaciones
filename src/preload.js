'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = async (channel, ...args) => {
  const res = await ipcRenderer.invoke(channel, ...args);
  if (!res.ok) throw new Error(res.error);
  return res.data;
};

contextBridge.exposeInMainWorld('api', {
  getState: () => call('state:get'),
  saveSettings: (s) => call('settings:save', s),
  saveClient: (c) => call('client:save', c),
  deleteClient: (id) => call('client:delete', id),
  saveQuote: (q) => call('quote:save', q),
  deleteQuote: (id) => call('quote:delete', id),
  duplicateQuote: (id) => call('quote:duplicate', id),
  renderHtml: (payload) => call('quote:html', payload),
  exportPdf: (id) => call('export:pdf', id),
  exportXlsx: (id) => call('export:xlsx', id),
  reveal: (p) => call('reveal', p),
  exportBackup: () => call('backup:export'),
  importBackup: () => call('backup:import'),
});
