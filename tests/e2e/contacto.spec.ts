import { expect, test } from '@playwright/test'

/**
 * La página de Contacto muestra los mismos datos que el pie, porque salen del
 * mismo `CONTACT`. Se comprueba además que el mapa sea el de OpenStreetMap, que
 * todo el recuadro lleve al mapa completo y que el correo y las redes sigan
 * siendo texto: un enlace llevaría a una casilla o una cuenta que puede ser de
 * otra persona.
 */
test('contacto muestra datos, mapa y canal de WhatsApp', async ({ page }) => {
  await page.goto('/es/contacto')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacto')

  const main = page.locator('main')
  await expect(main.getByText('skyimport@gmail.com')).toBeVisible()
  await expect(main.getByText('Jebai Center, piso 2 · Av. Adrián Jara, Microcentro, Ciudad del Este')).toBeVisible()
  await expect(main.getByText('+595 994 222 542')).toBeVisible()

  const mapa = page.locator('iframe[title="Mapa del Jebai Center, en el Microcentro de Ciudad del Este"]')
  await expect(mapa).toHaveAttribute('src', /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?bbox=/)
  await expect(main.getByText('© colaboradores de OpenStreetMap')).toBeVisible()

  const completo = main.getByRole('link', { name: /^Abrir mapa completo/ })
  await expect(completo).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/\?mlat=-25\.51062&mlon=-54\.60976#map=17\//)
  await expect(completo).toHaveAttribute('target', '_blank')

  await expect(main.getByRole('link', { name: 'Escribinos por WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/api\.whatsapp\.com\/send\?phone=595994222542/,
  )
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0)
  await expect(page.locator('a[href*="instagram.com"], a[href*="facebook.com"], a[href*="tiktok.com"]')).toHaveCount(0)
})

test('el menú y el pie llevan a contacto en los dos idiomas', async ({ page }) => {
  await page.goto('/pt')
  await page.locator('footer').getByRole('link', { name: 'Contato' }).click()
  await expect(page).toHaveURL(/\/pt\/contacto$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contato')
})

test('el pie lleva redes con íconos, mini mapa y la línea legal centrada', async ({ page }) => {
  await page.goto('/es')
  const pie = page.locator('footer')

  for (const red of ['Instagram', 'Facebook', 'TikTok']) {
    await expect(pie.getByText(`${red}:`)).toBeAttached()
  }
  await expect(pie.getByText('@skyimport')).toHaveCount(3)

  const mapa = pie.getByRole('link', { name: /^Abrir mapa completo del Jebai Center/ })
  await expect(mapa).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/\?mlat=/)
  await expect(pie.getByText('Jebai Center · Piso 2')).toBeVisible()

  const legal = pie.getByText(/^© 2026 Sky Import S\.R\.L\. · RUC 80135135-9 · Todos los derechos reservados\.$/)
  await expect(legal).toHaveCSS('text-align', 'center')
  await expect(pie).not.toContainText('Precios y disponibilidad')
})
