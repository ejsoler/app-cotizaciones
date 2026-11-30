# Cotizaciones

Aplicación de escritorio (macOS, Windows y Linux) hecha con Electron para crear cotizaciones, guardar clientes y exportar a PDF y Excel con la imagen de tu empresa.

[![Apóyame en Ko-fi](https://img.shields.io/badge/Ko--fi-Ap%C3%B3yame-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/ejsoler)

![Cotizaciones](docs/screenshots/1-cotizaciones.png)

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
Si la app te resulta útil, puedes apoyar su desarrollo en [ko-fi.com/ejsoler](https://ko-fi.com/ejsoler). ¡Gracias!
