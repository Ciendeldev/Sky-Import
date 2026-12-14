'use client'

/**
 * ZONAS DE ENVÍO Y CUPONES EN EL CLIENTE
 *
 * Las zonas se leen de la base cuando hay Supabase, y caen a un juego mínimo
 * cuando todavía no lo hay: la tienda tiene que poder venderse el primer día,
 * antes de que existan las claves.
 *
 * El cupón NO se valida acá. Se manda a `validate_coupon`, que vive en la base
 * y devuelve el descuento ya calculado. El navegador nunca ve la lista de
 * códigos ni sus condiciones: si esto fuera un cálculo de cliente, cualquiera
 * podría leer el bundle y descubrir los cupones vigentes.
 */

import { hasSupabaseBrowser, supabaseBrowser } from '@/lib/supabase/client'
import type { Locale } from '@/lib/i18n/locales'
import type {
  CouponKind,
  PlaceOrderResult,
  ShippingZoneRow,
  ValidateCouponResult,
} from '@/lib/supabase/types'

/**
 * Una zona es un DESTINO, no una tarifa.
 *
 * La tienda no publica ningún costo de envío, y es una decisión, no un
 * olvido. Sky Import manda piezas desde Ciudad del Este a todo el país por
 * empresa de transporte: el flete depende del peso, del volumen y del
 * destino —no cuesta lo mismo un tubo de pasta térmica que un gabinete ATX—,
 * y nadie puede saber de antemano cuánto sale llevar un pedido a un pueblo
 * del Chaco. Publicar una cifra fija sería inventarla, y corregirla después
 * en la conversación es la peor manera de empezar una venta.
 *
 * Así que el envío no tiene número en ninguna pantalla: se acuerda en el
 * mismo WhatsApp donde se cierra todo lo demás. El total que la tienda
 * muestra es el de las piezas, y lo dice con esas palabras.
 */
export interface Zone {
  slug: string
  name: { es: string; pt: string }
  note: { es: string; pt: string }
  requiresAddress: boolean
}

/**
 * Las tres zonas de arranque, iguales a las de la migración de datos base.
 * Con Supabase conectado, mandan las de la base y el operador las edita.
 */
export const FALLBACK_ZONES: Zone[] = [
  {
    slug: 'retiro-local',
    name: { es: 'Retiro en el local', pt: 'Retirada na loja' },
    note: {
      es: 'Ciudad del Este. Coordinamos horario por WhatsApp.',
      pt: 'Ciudad del Este. Combinamos o horário pelo WhatsApp.',
    },
    requiresAddress: false,
  },
  {
    slug: 'ciudad-del-este',
    name: { es: 'Ciudad del Este', pt: 'Ciudad del Este' },
    note: {
      es: 'Entrega dentro de la ciudad, coordinada por WhatsApp.',
      pt: 'Entrega dentro da cidade, combinada pelo WhatsApp.',
    },
    requiresAddress: true,
  },
  {
    slug: 'asuncion',
    name: { es: 'Asunción', pt: 'Assunção' },
    note: {
      es: 'Envío por empresa de transporte. Llega en 24 a 48 horas hábiles.',
      pt: 'Envio por transportadora. Chega em 24 a 48 horas úteis.',
    },
    requiresAddress: true,
  },
  {
    slug: 'otra-ciudad',
    name: { es: 'Otra ciudad', pt: 'Outra cidade' },
    note: {
      es: 'Escribí tu ciudad en la dirección. Coordinamos el costo exacto por WhatsApp.',
      pt: 'Escreva sua cidade no endereço. Combinamos o custo exato pelo WhatsApp.',
    },
    // La nota ya decía que el costo se acuerda; cobrar 10 fijos la contradecía.
    requiresAddress: true,
  },
]

function toZone(row: ShippingZoneRow): Zone {
  return {
    slug: row.slug,
    name: { es: row.name_es, pt: row.name_pt },
    note: { es: row.note_es, pt: row.note_pt },
    requiresAddress: row.requires_address,
  }
}

export async function fetchZones(): Promise<Zone[]> {
  if (!hasSupabaseBrowser) return FALLBACK_ZONES
  try {
    const { data, error } = await supabaseBrowser()
      .from('shipping_zones')
      .select('*')
      .eq('active', true)
      .order('sort_order')
    if (error || !data || data.length === 0) return FALLBACK_ZONES
    return data.map(toZone)
  } catch {
    // Sin red, la tienda sigue vendiendo con las zonas de arranque.
    return FALLBACK_ZONES
  }
}

export function zoneName(zone: Zone | null, locale: Locale): string {
  return zone ? zone.name[locale] : ''
}

// ─────────────────────────────────────────────────────────────────── cupones

export type CouponCheck =
  | { ok: true; code: string; discountUsd: number; kind: CouponKind; value: number }
  | { ok: false; reason: string; minPurchaseUsd?: number }

export async function checkCoupon(code: string, subtotalUsd: number): Promise<CouponCheck> {
  const limpio = code.trim()
  if (!limpio) return { ok: false, reason: 'not_found' }

  if (!hasSupabaseBrowser) {
    // Sin base no hay cupones que comprobar. Se dice, en vez de aceptar uno
    // que después el vendedor tendría que rechazar por WhatsApp.
    return { ok: false, reason: 'offline' }
  }

  try {
    const { data, error } = await supabaseBrowser().rpc('validate_coupon', {
      p_code: limpio,
      p_subtotal_usd: subtotalUsd,
    })

    if (error || !data) return { ok: false, reason: 'offline' }

    const result = data as ValidateCouponResult
    if (result.ok) {
      return { ok: true, code: result.code, discountUsd: Number(result.discount_usd), kind: result.kind, value: Number(result.value) }
    }
    return {
      ok: false,
      reason: result.reason,
      minPurchaseUsd: result.min_purchase_usd,
    }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

// ─────────────────────────────────────────────────────────────────── pedidos

export interface PlaceOrderInput {
  items: Array<{ slug: string; variant_sku?: string | null; qty: number }>
  customer: {
    first_name: string
    last_name: string
    phone: string
    address?: string
    notes?: string
    locale: Locale
  }
  zoneSlug: string
  couponCode?: string | null
}

/**
 * Lo que la base grabó, en la forma que necesita el mensaje.
 *
 * El mensaje se escribe con ESTO y no con lo que calculó la página: si el
 * operador cambió un precio o la tasa mientras el cliente tenía el checkout
 * abierto, el pedido se grabó con los valores nuevos, y el vendedor va a mirar
 * el pedido del panel. Los dos tienen que decir lo mismo.
 */
export interface PlacedOrder {
  subtotalUsd: number
  discountUsd: number
  totalUsd: number
  fxPyg: number
  lines: Array<{ sku: string; name: string; variantLabel: string; qty: number; subtotalUsd: number }>
}

export type PlaceOrderOutcome =
  /**
   * Quedó registrado. `number` es el que va en el mensaje. `placed` es `null`
   * solo si la base todavía no devuelve las líneas (función anterior a la
   * migración `20260914000100`); entonces el mensaje usa lo de la página.
   */
  | { status: 'registrado'; number: string; placed: PlacedOrder | null }
  /**
   * No se pudo registrar, pero la venta SIGUE. Pasa cuando no hay base
   * conectada, cuando el catálogo todavía no se importó o cuando el servicio
   * no responde. El vendedor confirma por WhatsApp, como haría igual.
   */
  | { status: 'sin-registro'; reason: string }
  /**
   * La venta NO puede seguir: falta stock, el producto dejó de estar disponible
   * o la variante no es válida. No se convierte un rechazo comercial en venta.
   */
  | { status: 'bloqueado'; message: string }

/**
 * Registra el pedido antes de abrir WhatsApp.
 *
 * El cliente manda QUÉ pide, no cuánto cuesta: la función de la base relee los
 * precios y descuenta el stock en la misma transacción.
 *
 * **El registro nunca puede costar una venta.** Es una ayuda de seguimiento
 * comercial, no un requisito para vender: la tienda vendía por WhatsApp antes
 * de tener base y tiene que poder seguir haciéndolo si la base falla. Por eso
 * los rechazos de disponibilidad detienen el pedido: son hechos del negocio,
 * no fallos de infraestructura.
 */
/** Lee la respuesta de `place_order` sin confiar en su forma. */
export function placedFrom(result: Partial<PlaceOrderResult> | null): PlacedOrder | null {
  if (!result || !Array.isArray(result.lines) || result.lines.length === 0) return null
  const fxPyg = Number(result.fx_pyg)
  const totalUsd = Number(result.total_usd)
  if (!Number.isFinite(fxPyg) || fxPyg <= 0 || !Number.isFinite(totalUsd)) return null
  return {
    subtotalUsd: Number(result.subtotal_usd) || 0,
    discountUsd: Number(result.discount_usd) || 0,
    totalUsd,
    fxPyg,
    lines: result.lines.map((line) => ({
      sku: String(line.sku ?? ''),
      name: String(line.name ?? ''),
      variantLabel: String(line.variant_label ?? ''),
      qty: Number(line.qty) || 0,
      subtotalUsd: Number(line.subtotal_usd) || 0,
    })),
  }
}

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderOutcome> {
  if (!hasSupabaseBrowser) {
    return { status: 'sin-registro', reason: 'sin base configurada' }
  }

  try {
    const { data, error } = await supabaseBrowser().rpc('place_order', {
      p_items: input.items,
      p_customer: input.customer,
      p_zone_slug: input.zoneSlug,
      p_coupon_code: input.couponCode ?? null,
    })

    if (error) {
      // Un rechazo de disponibilidad no debe convertirse en un pedido por
      // WhatsApp que use el SKU base o una variante que ya se retiró.
      if (/sin stock suficiente|producto no disponible|variante no disponible|seleccioná una variante/i.test(error.message)) {
        return { status: 'bloqueado', message: error.message }
      }
      return { status: 'sin-registro', reason: error.message }
    }

    const result = data as Partial<PlaceOrderResult> | null
    const number = result?.order_number
    return number
      ? { status: 'registrado', number, placed: placedFrom(result) }
      : { status: 'sin-registro', reason: 'la base no devolvió número de pedido' }
  } catch (e) {
    // Red caída, servicio reiniciando, CORS… nada de esto es asunto del
    // cliente que está intentando comprar.
    return { status: 'sin-registro', reason: e instanceof Error ? e.message : 'error de red' }
  }
}
