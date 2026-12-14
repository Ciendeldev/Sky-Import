'use client'

import Image from 'next/image'
import Link from 'next/link'
import { BrandMark, Wordmark } from '@/components/brand/Wordmark'
import { Trace } from '@/components/motif/Trace'
import { Marquee, Reveal } from '@/components/motion/Motion'
import { useI18n } from '@/lib/i18n/context'
import { useCatalog } from '@/lib/catalog/context'
import { CONTACT, LEGAL, SITE, SOCIAL, hasWhatsapp, mapaCompleto, whatsappLink } from '@/config/site'

/**
 * El trazado sale del sello hacia los bordes: es el cuarto y último lugar donde
 * aparece el motivo de la casa. Encima, una cinta con las marcas del catálogo
 * que se detiene al acercar el puntero — un rótulo en movimiento, no un
 * carrusel: no hay nada que perderse si pasa de largo.
 *
 * Debajo, cuatro bloques: la marca con sus redes, la tienda, el contacto y un
 * mini mapa radar del Jebai Center, el mismo de la página de Contacto. La
 * línea final, centrada, lleva solo el © y el RUC.
 */
export function Footer() {
  const { t, l, locale, path } = useI18n()
  const { brands } = useCatalog()

  return (
    <footer className="relative border-t border-rule bg-surface">
      <div className="border-b border-rule py-5">
        <Marquee items={brands} duration={46} />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-16 h-28 overflow-hidden text-steel opacity-25">
        <Trace width={1400} height={112} lines={4} seed={41} className="h-full w-full" />
      </div>

      {/* Abajo deja lugar al botón flotante de WhatsApp: sin ese margen tapaba
          la línea final al llegar al final de la página. */}
      <div className="u-page relative pt-24 pb-28">
        {/* Tablet: dos columnas (marca y tienda, contacto y mapa). Desde 1024 px,
            las cuatro en fila; el mapa se lleva la columna más ancha porque
            más chico ya no se leen las calles. */}
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-12 lg:gap-x-8">
          <Reveal className="lg:col-span-3">
            <div className="flex items-center gap-2.5 text-fg">
              <BrandMark size={26} className="text-accent" animate="hover" />
              <Wordmark className="text-sm" />
              <span className="sr-only">{SITE.name}</span>
            </div>
            <p className="mt-5 text-[0.9375rem] leading-relaxed text-fg-mid">
              {l({
                es: 'Importación de componentes para montar, mejorar y personalizar computadoras. Publicamos la ficha técnica antes que la promesa comercial.',
                pt: 'Importação de componentes para montar, melhorar e personalizar computadores. Publicamos a ficha técnica antes da promessa comercial.',
              })}
            </p>
            <p className="u-label mt-6">{t('brand.place')}</p>

            <h2 className="u-label mt-8 mb-3 text-fg">{t('footer.social')}</h2>
            <ul className="space-y-2 text-[0.8125rem]">
              {SOCIAL.map((red) => (
                <li key={red.name} className="flex items-center gap-3">
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-part border border-rule text-fg-mid"
                    aria-hidden="true"
                  >
                    <IconoRed nombre={red.name} />
                  </span>
                  <span className="sr-only">{red.name}: </span>
                  <span className="font-mono text-fg">{red.handle}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal as="nav" delayIndex={1} className="lg:col-span-2" aria-labelledby="pie-tienda">
            <h2 id="pie-tienda" className="u-label mb-4 text-fg">
              {t('footer.explore')}
            </h2>
            <ul>
              {[
                { href: '/catalogo', label: t('nav.catalog') },
                { href: '/armar', label: t('nav.build') },
                { href: '/guias', label: t('nav.guides') },
                { href: '/contacto', label: t('nav.contact') },
                { href: '/carrito', label: t('nav.cart') },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={path(item.href)}
                    className="u-link u-tap text-[0.875rem] text-fg-mid hover:text-fg"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delayIndex={2} className="lg:col-span-3">
            <h2 className="u-label mb-4 text-fg">{t('footer.contact')}</h2>
            <dl className="space-y-4 text-[0.8125rem]">
              {hasWhatsapp ? (
                <div>
                  <dt className="u-label normal-case tracking-normal">WhatsApp</dt>
                  <dd>
                    <a
                      href={whatsappLink(t('wa.generic'))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="u-link u-tap font-mono whitespace-nowrap tabular-nums text-fg"
                    >
                      {CONTACT.whatsappDisplay}
                    </a>
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="u-label normal-case tracking-normal">{t('footer.email')}</dt>
                <dd className="mt-1 break-all text-fg-mid">{CONTACT.email}</dd>
              </div>
              <div>
                <dt className="u-label normal-case tracking-normal">{t('footer.address')}</dt>
                <dd className="mt-1 leading-relaxed text-fg-mid">{CONTACT.address[locale]}</dd>
              </div>
              <div>
                <dt className="u-label normal-case tracking-normal">{t('footer.hours')}</dt>
                <dd className="mt-1 leading-relaxed text-fg-mid">
                  {t('footer.weekdays')}: <span className="font-mono whitespace-nowrap tabular-nums">{CONTACT.hours.weekdays}</span>
                  <br />
                  {t('footer.saturday')}: <span className="font-mono whitespace-nowrap tabular-nums">{CONTACT.hours.saturday}</span>
                  <br />
                  {t('footer.sunday')}
                </dd>
              </div>
            </dl>
          </Reveal>

          <Reveal delayIndex={3} className="lg:col-span-4">
            <h2 className="u-label mb-4 text-fg">{t('footer.howToGet')}</h2>
            {/* Foto fija del mapa (ver scripts/generar-mapa-pie.mjs): el pie sale
                en todas las páginas y un iframe pediría teselas en cada visita.
                El centro de la foto es el Jebai Center; la zona y el rombo se
                dibujan encima, igual que en Contacto. */}
            <a
              href={mapaCompleto()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('contact.openMapLabel')}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              <span className="relative block aspect-[8/5] overflow-hidden rounded-part border border-rule transition-colors group-hover:border-accent">
                <Image
                  src="/images/mapa-jebai-radar.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 34vw, (min-width: 768px) 45vw, 92vw"
                  className="object-cover transition-transform duration-500 ease-rail group-hover:scale-[1.04]"
                />
                <span className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <span className="absolute inset-0 shadow-[inset_0_0_50px_10px_rgba(4,7,10,0.75)]" />
                  <span className="absolute top-2 left-2 size-3.5 border-t-2 border-l-2 border-accent" />
                  <span className="absolute top-2 right-2 size-3.5 border-t-2 border-r-2 border-accent" />
                  <span className="absolute bottom-2 left-2 size-3.5 border-b-2 border-l-2 border-accent" />
                  <span className="absolute right-2 bottom-2 size-3.5 border-r-2 border-b-2 border-accent" />
                  <span className="absolute top-1/2 left-1/2 aspect-square w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-accent bg-accent/15" />
                  <span className="absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-surface bg-accent shadow-[0_0_8px_var(--color-accent)]" />
                  <span className="absolute top-3 left-1/2 -translate-x-1/2 rounded-part border border-accent bg-surface/90 px-2 py-0.5 font-mono text-[0.625rem] font-semibold tracking-[0.12em] whitespace-nowrap text-fg uppercase">
                    {t('footer.mapChip')}
                  </span>
                </span>
              </span>
              <span className="u-link mt-2 inline-block text-[0.8125rem] text-fg-mid group-hover:text-fg">
                {t('contact.openMap')} ↗
              </span>
            </a>
            <p className="mt-1 text-[0.75rem] text-fg-low">{t('contact.attribution')}</p>
          </Reveal>
        </div>

        <div className="u-rule mt-14" />

        <p className="u-label mt-6 text-center leading-relaxed text-balance">
          {/* Cada pieza va entera: en teléfono la línea se parte en los puntos y
              no en el guion del RUC. */}
          <span className="whitespace-nowrap">
            © {LEGAL.year} {LEGAL.companyName}
          </span>{' '}
          · <span className="whitespace-nowrap">RUC {LEGAL.ruc}</span> ·{' '}
          <span className="whitespace-nowrap">{t('footer.rights')}</span>
        </p>
      </div>
    </footer>
  )
}

/**
 * Glifos de las redes, de un solo trazado y en el color del texto, como el de
 * WhatsApp del botón flotante (Simple Icons, dominio público).
 */
export function IconoRed({ nombre }: { nombre: (typeof SOCIAL)[number]['name'] }) {
  const trazos: Record<typeof nombre, string> = {
    Instagram:
      'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z',
    Facebook:
      'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
    TikTok:
      'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  }
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path fill="currentColor" d={trazos[nombre]} />
    </svg>
  )
}
