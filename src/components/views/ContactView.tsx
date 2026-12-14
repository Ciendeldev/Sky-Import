'use client'

import Link from 'next/link'
import { Reveal, SplitWords } from '@/components/motion/Motion'
import { IconoRed } from '@/components/chrome/Footer'
import { useI18n } from '@/lib/i18n/context'
import { CONTACT, MAPA, SITE, SOCIAL, hasWhatsapp, mapaCompleto, mapaEmbebido, whatsappLink } from '@/config/site'

/**
 * Página de Contacto: los mismos datos del pie, con lugar para respirar, y el
 * mapa de la zona. No hay formulario a propósito: el canal real de la tienda es
 * WhatsApp, y un formulario que no llega a ninguna bandeja sería una promesa
 * vacía. Todos los datos salen de `CONTACT` y `SOCIAL`, igual que en el pie,
 * así que no pueden contradecirse.
 */
/** Centro del mapa en grados y minutos, como el rótulo de un GPS: 25°30′ S · 54°36′ O. */
function coordenadas(): string {
  const gm = (v: number) => {
    const abs = Math.abs(v)
    return `${Math.floor(abs)}°${String(Math.floor((abs % 1) * 60)).padStart(2, '0')}′`
  }
  return `${gm(MAPA.centro.lat)} S · ${gm(MAPA.centro.lon)} O`
}

export function ContactView() {
  const { t, path, locale } = useI18n()

  const notas = [
    { titulo: t('contact.pickupTitle'), cuerpo: t('contact.pickupBody') },
    { titulo: t('contact.shippingTitle'), cuerpo: t('contact.shippingBody') },
    { titulo: t('contact.adviceTitle'), cuerpo: t('contact.adviceBody'), enlace: path('/guias') },
  ]

  return (
    <div className="bg-surface text-fg">
      <header className="u-page pt-28 pb-12 lg:pt-36">
        <Reveal>
          <p className="u-eyebrow">{t('contact.eyebrow')}</p>
        </Reveal>
        <SplitWords
          as="h1"
          start="now"
          text={t('contact.title')}
          className="u-display mt-5 text-[clamp(2.2rem,5.5vw,4rem)]"
        />
        <Reveal delayIndex={2}>
          <p className="u-measure mt-5 text-[1.0625rem] leading-relaxed text-fg-mid">{t('contact.lede')}</p>
        </Reveal>
      </header>

      <div className="u-page pb-24">
        <div className="grid gap-10 border-t border-rule pt-10 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:col-span-5">
            {hasWhatsapp ? (
              <a
                href={whatsappLink(t('wa.generic'))}
                target="_blank"
                rel="noopener noreferrer"
                className="u-btn u-btn-solid min-h-[48px] w-full justify-center gap-2.5 sm:w-auto"
              >
                {t('contact.writeUs')}
              </a>
            ) : null}

            <dl className="mt-10 grid gap-x-8 gap-y-6 text-[0.9375rem] sm:grid-cols-2 lg:grid-cols-1">
              {hasWhatsapp ? (
                <div>
                  <dt className="u-label">WhatsApp</dt>
                  <dd className="mt-1.5 font-mono whitespace-nowrap tabular-nums text-fg">{CONTACT.whatsappDisplay}</dd>
                </div>
              ) : null}
              <div>
                <dt className="u-label">{t('footer.email')}</dt>
                <dd className="mt-1.5 break-all text-fg">{CONTACT.email}</dd>
              </div>
              <div>
                <dt className="u-label">{t('footer.address')}</dt>
                <dd className="mt-1.5 leading-relaxed text-fg">{CONTACT.address[locale]}</dd>
              </div>
              <div>
                <dt className="u-label">{t('footer.hours')}</dt>
                <dd className="mt-1.5 leading-relaxed text-fg-mid">
                  {t('footer.weekdays')}: <span className="font-mono tabular-nums text-fg">{CONTACT.hours.weekdays}</span>
                  <br />
                  {t('footer.saturday')}: <span className="font-mono tabular-nums text-fg">{CONTACT.hours.saturday}</span>
                  <br />
                  {t('footer.sunday')}
                </dd>
              </div>
            </dl>

            <h2 className="u-label mt-10 mb-3">{t('footer.social')}</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-3 text-[0.875rem]">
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

          {/* El mapa queda fuera de la animación de entrada: Leaflet calcula el
              zoom con el tamaño que tiene al cargar, y si arranca desplazado o
              invisible encuadra media ciudad en vez del Jebai Center. */}
          <div className="lg:col-span-7">
            <figure>
              {/* Mapa real de OpenStreetMap con estética de radar de videojuego.
                  El filtro invierte la luz y devuelve el tono (hue-rotate 180°):
                  el fondo queda oscuro pero el río sigue azul, las plazas verdes
                  y las avenidas naranjas, como una ruta marcada.
                  El mapa no se arrastra: está `inert` y todo el recuadro es un
                  enlace al mapa completo. Así la zona dibujada encima no se
                  despega de las calles, y el que quiere moverse o acercarse lo
                  hace en OpenStreetMap. El iframe sobra 80 px por lado para
                  esconder sus botones de zoom, que acá no harían nada; el
                  crédito de OpenStreetMap se repite abajo, en el pie de figura. */}
              <div className="relative aspect-square overflow-hidden rounded-part border border-rule bg-surface-sunk sm:aspect-[4/3]">
                <div inert className="pointer-events-none absolute -inset-20">
                  <iframe
                    src={mapaEmbebido()}
                    title={t('contact.mapTitle')}
                    referrerPolicy="no-referrer"
                    className="h-full w-full [filter:invert(0.9)_hue-rotate(180deg)_saturate(1.5)_contrast(1.12)_brightness(1.08)]"
                  />
                </div>

                {/* Radar: viñeta, esquinas, norte, zona y coordenadas. */}
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <div className="absolute inset-0 shadow-[inset_0_0_90px_24px_rgba(4,7,10,0.8)]" />
                  <span className="absolute top-3 left-3 size-5 border-t-2 border-l-2 border-accent" />
                  <span className="absolute top-3 right-3 size-5 border-t-2 border-r-2 border-accent" />
                  <span className="absolute bottom-3 left-3 size-5 border-b-2 border-l-2 border-accent" />
                  <span className="absolute right-3 bottom-3 size-5 border-r-2 border-b-2 border-accent" />

                  <span className="absolute top-3 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-accent bg-surface/85 font-mono text-[0.6875rem] font-semibold text-fg">
                    N
                  </span>

                  <div className="absolute top-1/2 left-1/2 aspect-square w-[34%] -translate-x-1/2 -translate-y-1/2">
                    <span className="u-radar-pulso absolute inset-0 rounded-full border-2 border-accent" />
                    <span className="absolute inset-0 rounded-full border-2 border-dashed border-accent bg-accent/15" />
                    <span className="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-surface bg-accent shadow-[0_0_10px_var(--color-accent)]" />
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-part border border-accent bg-surface/90 px-2 py-1 font-mono text-[0.625rem] font-semibold tracking-[0.14em] whitespace-nowrap text-fg uppercase">
                      {t('contact.zone')}
                    </span>
                  </div>

                  <span className="absolute top-12 left-4 font-mono text-[0.625rem] tracking-[0.14em] text-fg uppercase [text-shadow:0_1px_3px_#000] sm:top-4 sm:left-10">
                    {SITE.city}
                  </span>
                  <span className="absolute bottom-4 left-10 font-mono text-[0.625rem] tabular-nums tracking-[0.08em] text-fg [text-shadow:0_1px_3px_#000]">
                    {coordenadas()}
                  </span>
                </div>

                <a
                  href={mapaCompleto()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('contact.openMapLabel')}
                  className="group absolute inset-0 flex items-end justify-center pb-10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent"
                >
                  <span className="rounded-part border border-accent bg-surface/90 px-3 py-2 font-mono text-[0.6875rem] font-medium tracking-[0.12em] text-fg uppercase transition-colors group-hover:bg-accent group-hover:text-surface group-focus-visible:bg-accent group-focus-visible:text-surface">
                    {t('contact.openMap')} ↗
                  </span>
                </a>
              </div>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                <span className="u-label">{t('contact.mapCaption')}</span>
                <span className="text-[0.75rem] text-fg-low">{t('contact.attribution')}</span>
              </figcaption>
            </figure>
          </div>
        </div>

        <ul className="mt-16 grid gap-px overflow-hidden rounded-part border border-rule bg-rule md:grid-cols-3">
          {notas.map((nota, i) => (
            <Reveal as="li" key={nota.titulo} delayIndex={i} className="bg-surface p-6 lg:p-8">
              <span className="font-mono text-[0.6875rem] tabular-nums text-accent">{String(i + 1).padStart(2, '0')}</span>
              <h2 className="u-display-sm mt-3 text-[1.25rem]">{nota.titulo}</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-fg-mid">
                {nota.cuerpo}
                {nota.enlace ? (
                  <>
                    {' '}
                    <Link href={nota.enlace} className="u-link text-fg">
                      {t('nav.guides')} →
                    </Link>
                  </>
                ) : null}
              </p>
            </Reveal>
          ))}
        </ul>
      </div>
    </div>
  )
}
