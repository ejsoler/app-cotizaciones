# Cotizaciones

Aplicación de escritorio (macOS, Windows y Linux) hecha con Electron para crear cotizaciones, guardar clientes y exportar a PDF y Excel con la imagen de tu empresa.

<p align="center">
  <a href="https://ko-fi.com/ejsoler"><img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Apóyame en Ko-fi" /></a>
</p>

<p align="center">
  <img src="docs/screenshots/1-cotizaciones.png" alt="Lista de cotizaciones con resumen" />
</p>

## Descargar

Descarga la última versión desde [**Releases**](https://github.com/ejsoler/app-cotizaciones/releases/latest):

| Sistema | Archivo |
|---|---|
| macOS (Apple Silicon) | [`Cotizaciones-1.0.0-mac-arm64.dmg`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-1.0.0-mac-arm64.dmg) |
| macOS (Intel) | [`Cotizaciones-1.0.0-mac-x64.dmg`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-1.0.0-mac-x64.dmg) |
| Windows (instalador) | [`Cotizaciones-Setup-1.0.0-win-x64.exe`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-Setup-1.0.0-win-x64.exe) |
| Windows (portable) | [`Cotizaciones-1.0.0-win-x64-portable.exe`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-1.0.0-win-x64-portable.exe) |
| Linux (AppImage) | [`Cotizaciones-1.0.0-linux-x86_64.AppImage`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-1.0.0-linux-x86_64.AppImage) |
| Linux (Debian/Ubuntu) | [`Cotizaciones-1.0.0-linux-amd64.deb`](https://github.com/ejsoler/app-cotizaciones/releases/download/v1.0.0/Cotizaciones-1.0.0-linux-amd64.deb) |

Los instaladores no están firmados: la primera vez, el sistema puede pedir confirmación para abrirlos (en macOS, clic derecho → *Abrir*; en Windows, *Más información* → *Ejecutar de todas formas*). Los detalles están en las [notas del release](https://github.com/ejsoler/app-cotizaciones/releases/tag/v1.0.0).

## Funciones
- **Clientes**: alta, edición y baja; ficha con todas sus cotizaciones y el total aceptado.
- **Cotizaciones**: partidas con cantidad, unidad, precio y descuento; impuesto; estado (Borrador, Enviada, Aceptada, Rechazada); numeración automática; duplicar; vista previa en vivo.
- **Marca**: logotipo, colores, tipografía, diseño del encabezado, tamaño de página, moneda, formato numérico, impuesto, términos y pie de página, con vista previa.
- **Exportar**: PDF idéntico a la vista previa y Excel (.xlsx) con fórmulas, logotipo y colores.
- **Datos**: archivo JSON local; copia de seguridad y restauración desde *Marca y ajustes*.
- Tema claro y oscuro según el sistema.

## Capturas
| Clientes | Editor de cotización |
|---|---|
| ![Clientes](docs/screenshots/2-clientes.png) | ![Editor](docs/screenshots/3-editor.png) |

![Marca y ajustes](docs/screenshots/4-marca-y-ajustes.png)

*Las capturas usan datos de ejemplo.*

## Uso
```bash
npm install
npm start
```

## Instaladores
```bash
npm run dist:mac     # macOS
npm run dist:win     # Windows
npm run dist:linux   # Linux
```
Se generan en `dist/`. Cada sistema se compila mejor desde ese mismo sistema.

## Estructura
- `src/main.js`, `src/preload.js`: proceso principal y puente seguro (IPC).
- `src/store.js`: almacenamiento en JSON.
- `src/quote.js`: cálculos y plantilla HTML de la cotización (vista previa y PDF).
- `src/exporters.js`: exportación a PDF y Excel.
- `src/renderer/`: interfaz.
- `build/`: ícono de la app.

## Apoyo

Si Cotizaciones te resulta útil, puedes apoyar su desarrollo en Ko-fi:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/ejsoler)

## Licencia

[MIT](LICENSE)

La app incluye [ExcelJS](https://github.com/exceljs/exceljs) (MIT) y [Electron](https://www.electronjs.org) (MIT).
