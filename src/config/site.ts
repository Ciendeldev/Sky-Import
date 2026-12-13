/**
 * Configuración única de la casa.
 *
 * Todo lo que un operador tendría que cambiar vive acá y en ningún otro sitio:
 * contacto, tipo de cambio, umbrales comerciales. Nada de esto se repite en los
 * componentes.
 */

/**
 * Dominio público de la tienda.
 *
 * De acá salen la URL canónica, el sitemap, las etiquetas Open Graph y —lo que
 * más duele si se equivoca— el enlace a la ficha que viaja dentro de cada
 * mensaje de WhatsApp. Un origen mal escrito no rompe ninguna compilación:
 * simplemente manda a los clientes a otra parte.
 *
 * Estuvo apuntando a `sky-import.vercel.app`, que es de otra empresa. El
 * despliegue real es `sky-import-jet.vercel.app`. Para que no vuelva a pasar,
 * el día que haya dominio propio basta con definir `NEXT_PUBLIC_SITE_ORIGIN`
 * en Vercel: no hace falta tocar el código ni volver a acordarse de este
 * archivo.
 */
function resolveOrigin(): string {
  const declarado = process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim()
  if (declarado) return declarado.replace(/\/+$/, '')
  return 'https://sky-import-jet.vercel.app'
}

export const SITE = {
  name: 'Sky Import',
  /** Marca denominativa partida — se compone en el sello. */
  wordmark: ['SKY', 'IMPORT'] as const,
  city: 'Ciudad del Este',
  region: 'Alto Paraná',
  country: 'Paraguay',
  /** Sin dominio propio todavía: el subdominio del despliegue. */
  origin: resolveOrigin(),
} as const

/**
 * Contacto comercial.
 *
 * `whatsapp` en formato internacional sin signos. Si se deja vacío, la interfaz
 * oculta por completo todo CTA de WhatsApp en lugar de publicar un enlace falso.
 */
export const CONTACT = {
  whatsapp: '595994222542',
  whatsappDisplay: '+595 994 222 542',
  /**
   * Sky Import es un comercio FICTICIO, creado para el proyecto de la cátedra.
   * El correo usa un dominio que no existe (`skyimport.com.py` no resuelve en
   * DNS, comprobado el 13/12/2026): un mensaje enviado ahí rebota y no le
   * llega a ninguna persona real.
   */
  email: 'ventas@skyimport.com.py',
  address: 'Microcentro, Ciudad del Este, Alto Paraná',
  hours: { weekdays: '08:00 – 18:00', saturday: '08:00 – 12:00' },
} as const

/**
 * Datos legales de ejemplo del comercio ficticio. El RUC tiene un dígito
 * verificador válido (módulo 11 de la SET), pero no corresponde a un
 * contribuyente registrado de este proyecto; el pie lo acompaña siempre del
 * aviso de que el sitio es académico, para que nadie lo tome por real.
 */
export const LEGAL = {
  companyName: 'Sky Import S.R.L.',
  ruc: '80135135-9',
  year: 2026,
} as const

/**
 * Redes sociales. Como el comercio no existe, no tiene perfiles: los íconos
 * llevan a la portada de cada red y nunca a una cuenta inventada, que podría
 * ser de otra persona.
 */
export const SOCIAL = [
  { name: 'Instagram', href: 'https://www.instagram.com/' },
  { name: 'Facebook', href: 'https://www.facebook.com/' },
  { name: 'TikTok', href: 'https://www.tiktok.com/' },
] as const

export const hasWhatsapp = CONTACT.whatsapp.length > 0

export function whatsappLink(message: string): string {
  // El enlace corto wa.me altera caracteres astrales durante la redirección.
  // La URL oficial directa conserva el texto al entregarlo a la app y a WhatsApp Web.
  return `https://api.whatsapp.com/send?phone=${CONTACT.whatsapp}&text=${encodeURIComponent(message)}`
}

/**
 * Tipo de cambio REFERENCIAL de RESPALDO.
 *
 * El USD es la fuente de verdad de todo precio del catálogo; PYG y BRL se derivan.
 * No hay ninguna fuente en vivo detrás de estos números y la interfaz nunca afirma
 * que lo haya: en toda pantalla donde aparece una moneda derivada se muestra la
 * palabra «referencial».
 *
 * La tasa que se usa de verdad es la que el operador guarda desde el panel, en
 * `settings.fx`: la lee `src/lib/catalog/source.ts` y es la misma con la que
 * `place_order` graba cada pedido. Este objeto solo entra cuando la base no
 * responde o todavía no tiene la fila. Editarlo NO cambia la tasa publicada.
 */
export const FX = {
  /** Guaraníes por dólar. */
  PYG: 7400,
  /** Reales por dólar. */
  BRL: 5.4,
  /** Fecha de la referencia, en texto plano — nunca se calcula en render. */
  reference: '2026-07',
} as const

/**
 * Umbrales comerciales de los que se derivan los estados visibles.
 *
 * Igual que `FX`, es el respaldo: el umbral vigente es el de `settings.rules`,
 * que el operador edita desde el panel.
 *
 * Acá vivían también un umbral de «envío bonificado» y una tarifa única de
 * flete. Los dos se fueron: el costo del envío depende de la ciudad y vive en
 * `shipping_zones`, y no hay envío gratis. Una tienda que importa piezas y las
 * manda por transporte paga el flete siempre; anunciarlo como regalo en un
 * pedido de millones era una promesa que el local no podía sostener.
 */
export const RULES = {
  /** Al llegar o bajar de esta cantidad, la pieza muestra «últimas unidades». */
  lowStockAt: 3,
} as const
