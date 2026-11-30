const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1024, height: 1024, useContentSize: true, transparent: true, frame: false, backgroundColor: '#00000000', webPreferences: { offscreen: false } });
  const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<style>html,body{margin:0;background:transparent}svg{display:block}</style>' + svg));
  await new Promise((r) => setTimeout(r, 500));
  let img = await w.webContents.capturePage();
  if (img.getSize().width !== 1024) img = img.resize({ width: 1024, height: 1024, quality: 'best' });
  fs.writeFileSync(path.join(__dirname, 'icon.png'), img.toPNG());
  console.log('png', img.getSize());
  app.exit(0);
});
