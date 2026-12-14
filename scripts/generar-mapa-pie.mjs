/**
 * Genera la imagen del mini mapa radar del pie: `public/images/mapa-jebai-radar.jpg`.
 *
 * Es el mismo mapa de OpenStreetMap que la página de Contacto, con el mismo
 * filtro, pero fotografiado una vez en lugar de embebido. El pie aparece en
 * todas las páginas: un iframe ahí pediría teselas a OpenStreetMap en cada
 * visita, y una foto fija pesa unos pocos KB y funciona sin depender de nadie.
 * La zona, el rombo y el cartel se dibujan encima en HTML, como en Contacto.
 *
 * Uso: node scripts/generar-mapa-pie.mjs
 * Hace falta repetirlo solo si cambia la ubicación (`MAPA.centro` en site.ts).
 */
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

// Jebai Center (nodo 4539731012 de OpenStreetMap). Mismo valor que MAPA.centro.
const centro = { lat: -25.51062, lon: -54.60976 }
// ~700 m de ancho por ~420 m de alto: a 400 × 250 px el mapa elige el zoom 16,
// el mismo tamaño de letra con que se ve en el pie (la tarjeta mide unos 270–400 px).
const bbox = [centro.lon - 0.0035, centro.lat - 0.0019, centro.lon + 0.0035, centro.lat + 0.0019]
const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox.map((v) => v.toFixed(5)).join('%2C')}&layer=mapnik`
const salida = resolve('public/images/mapa-jebai-radar.jpg')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 400, height: 250 }, deviceScaleFactor: 2 })
await page.goto(url, { waitUntil: 'networkidle' })
// Sin botones de zoom ni crédito: el crédito lo pone el pie, en texto.
await page.addStyleTag({
  content: `.maplibregl-control-container, .leaflet-control-container { display: none !important; }
            html { filter: invert(0.9) hue-rotate(180deg) saturate(1.5) contrast(1.12) brightness(1.08); }`,
})
await page.waitForLoadState('networkidle')
await page.waitForTimeout(1500)
await mkdir(resolve('public/images'), { recursive: true })
await page.screenshot({ path: salida, type: 'jpeg', quality: 82 })
await browser.close()
console.log(`OK -> ${salida}`)
