/**
 * Genera los manuales del Hito 3 de la cátedra (UNISAL — Taller de Lenguaje 135):
 *
 *   - Manual de Usuario del Administrador (el docente indicó que el manual de
 *     usuario se hace solo para el administrador: el cliente de la tienda no
 *     tiene cuenta ni necesita material impreso).
 *   - Manual de Seguridad del Sistema (políticas de acceso, roles y contraseñas).
 *
 *   npm run docs:manuales
 *
 * Usa la misma carátula, tipografía y tablas que el SRS para que los tres
 * documentos de la entrega se lean como una sola serie. Corre fuera de la
 * compilación: no toca el presupuesto de `size-limit`.
 */

import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} = require('docx')

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs')
const SRS = join(RAIZ, 'srs')
const SALIDA = join(RAIZ, 'manuales')
const CAPTURAS = join(SALIDA, 'capturas')
mkdirSync(SALIDA, { recursive: true })

const W = 9638
const CEBRA = 'F7F9FB'
const FECHA = '14 de diciembre de 2026'
const VERSION = '1.0 — Entrega del Hito 3'

// ─────────────────────────────────────────────────────────────── utilidades

/** Párrafo que admite **negritas** en línea, para no partir cada frase en runs a mano. */
function p(text, opts = {}) {
  const partes = String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
  return new Paragraph({
    spacing: { after: 120, line: 276 },
    ...opts,
    children: partes.map((t) =>
      t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun({ text: t, ...opts.run }),
    ),
  })
}
const negrita = (text) => p(text, { run: { bold: true }, keepNext: true })
const h1 = (text, salto = true) =>
  new Paragraph({ text, heading: HeadingLevel.HEADING_1, pageBreakBefore: salto, keepNext: true, spacing: { before: 200, after: 200 } })
const h2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 280, after: 140 } })

function bullet(text) {
  const partes = String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
  return new Paragraph({
    numbering: { reference: 'vinetas', level: 0 },
    spacing: { after: 80 },
    children: partes.map((t) => (t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun(t))),
  })
}

/** Lista numerada de pasos. Cada lista reinicia su numeración. */
let listas = 0
function pasos(items) {
  const instancia = ++listas
  return items.map((text) => {
    const partes = String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
    return new Paragraph({
      numbering: { reference: 'pasos', level: 0, instance: instancia },
      spacing: { after: 80 },
      children: partes.map((t) => (t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun(t))),
    })
  })
}

/** Recuadro de aviso: una tabla de una celda con fondo, como las notas de la guía. */
function aviso(titulo, texto) {
  return new Table({
    columnWidths: [W],
    width: { size: W, type: WidthType.DXA },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'EAF2F7' },
            borders: Object.fromEntries(['top', 'bottom', 'right'].map((s) => [s, { style: BorderStyle.SINGLE, size: 4, color: 'C9D8E2' }]).concat([['left', { style: BorderStyle.SINGLE, size: 24, color: '2B6A8E' }]])),
            margins: { top: 100, bottom: 100, left: 180, right: 140 },
            children: [
              new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: titulo, bold: true, size: 20 })] }),
              new Paragraph({ spacing: { after: 20, line: 260 }, children: [new TextRun({ text: texto, size: 20 })] }),
            ],
          }),
        ],
      }),
    ],
  })
}
const espacio = (after = 160) => new Paragraph({ text: '', spacing: { after } })

function cell(text, { w, bold = false, fill, size = 20 } = {}) {
  const lineas = Array.isArray(text) ? text : [text]
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    borders: Object.fromEntries(['top', 'bottom', 'left', 'right'].map((s) => [s, { style: BorderStyle.SINGLE, size: 4, color: 'D9D9D9' }])),
    shading: fill ? { type: ShadingType.CLEAR, fill } : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    children: lineas.map(
      (l) => new Paragraph({ spacing: { after: 40, line: 260 }, children: [new TextRun({ text: String(l), bold, size, color: '000000' })] }),
    ),
  })
}

function tabla(encabezados, filas, anchos) {
  const total = anchos.reduce((a, b) => a + b, 0)
  anchos = anchos.map((a) => Math.round((a / total) * W))
  anchos[anchos.length - 1] += W - anchos.reduce((a, b) => a + b, 0)
  return new Table({
    columnWidths: anchos,
    width: { size: W, type: WidthType.DXA },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: encabezados.map((h, i) => cell(h, { w: anchos[i], bold: true, fill: 'D6E4EC' })) }),
      ...filas.map((fila, n) => new TableRow({ cantSplit: true, children: fila.map((c, i) => cell(c, { w: anchos[i], fill: n % 2 ? CEBRA : undefined })) })),
    ],
  })
}

function medidaPng(ruta) {
  const b = readFileSync(ruta)
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

let figuras = 0
/** Figura numerada. Las capturas altas se limitan en alto para que quepan en la página. */
function figura(ruta, pie, { ancho = 600, altoMax = 640 } = {}) {
  const m = medidaPng(ruta)
  let w = ancho
  let h = Math.round((ancho * m.h) / m.w)
  if (h > altoMax) {
    h = altoMax
    w = Math.round((altoMax * m.w) / m.h)
  }
  const n = ++figuras
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 120, after: 80 },
      children: [new ImageRun({ type: 'png', data: readFileSync(ruta), altText: { title: `Figura ${n}`, description: pie, name: `figura-${n}` }, transformation: { width: w, height: h } })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [new TextRun({ text: `Figura ${n} — ${pie}`, size: 18, italics: true, color: '5B6875' })],
    }),
  ]
}
const captura = (archivo, pie, opts) => figura(join(CAPTURAS, archivo), pie, opts)

function sello(ruta, ancho) {
  const m = medidaPng(ruta)
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 0 },
    children: [new ImageRun({ type: 'png', data: readFileSync(ruta), transformation: { width: ancho, height: Math.round((ancho * m.h) / m.w) } })],
  })
}

// ─────────────────────────────────────────────────────────────── carátula

function portada({ titulo1, titulo2, norma, extra = [] }) {
  return [
    espacio(340),
    sello(join(SRS, 'unisal.png'), 108),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 40 }, children: [new TextRun({ text: 'UNIVERSIDAD SAN LORENZO', bold: true, size: 30, characterSpacing: 60 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 30 }, children: [new TextRun({ text: 'FACULTAD DE INGENIERÍA EN INFORMÁTICA', bold: true, size: 21, characterSpacing: 40 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 620 }, children: [new TextRun({ text: 'Taller de Lenguaje · Asignatura 135 · Décimo Semestre', size: 19, color: '5B6875' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: titulo1, size: 40, bold: true, color: '12181F', characterSpacing: 30 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: titulo2, size: 40, bold: true, color: '12181F', characterSpacing: 30 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 500 }, children: [new TextRun({ text: norma, size: 19, characterSpacing: 30 })] }),
    sello(join(SRS, 'marca.png'), 300),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 0 }, children: [new TextRun({ text: 'Componentes para PC · Ciudad del Este, Paraguay', size: 19, color: '40546B' })] }),
    espacio(620),
    tabla(
      ['Campo', 'Detalle'],
      [
        ['Autor / Estudiante', 'Cielo Medina'],
        ['Docente Evaluador', 'Adrian Lopez'],
        ['Cliente del sistema', 'Sky Import — Ciudad del Este, Paraguay'],
        ['Fecha de Revisión', FECHA],
        ['Asignatura / Cátedra', 'Taller de Lenguaje 135 (Décimo Semestre, Ingeniería en Informática)'],
        ['Versión del Documento', VERSION],
        ...extra,
      ],
      [2800, 6226],
    ),
    new Paragraph({ children: [new PageBreak()] }),
  ]
}

function control(detalle) {
  return [
    new Paragraph({ text: 'Ficha de Control del Documento', heading: HeadingLevel.HEADING_1, spacing: { before: 0, after: 200 } }),
    p('Esta sección registra las versiones del documento, su responsable y los cambios incorporados. Las firmas se consignan al formalizar la aprobación.'),
    tabla(['Fecha', 'Versión', 'Autor(es)', 'Detalles de la Revisión / Cambios'], [['14/12/2026', '1.0', 'Cielo Medina', detalle]], [1300, 1100, 2200, 4426]),
    espacio(260),
    h2('Firmas y Aprobaciones'),
    tabla(
      ['Rol / Entidad', 'Firma / Aprobación', 'Fecha'],
      [
        ['Por el Proveedor (Estudiante / Desarrollador)', '', ''],
        ['Por el Cliente (Sky Import)', '', ''],
        ['Docente Evaluador (Adrian Lopez)', '', ''],
      ],
      [3600, 3626, 1800],
    ),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({ text: 'Tabla de Contenido', heading: HeadingLevel.HEADING_1, spacing: { before: 0, after: 200 } }),
    new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2' }),
  ]
}

function documento({ titulo, encabezado, cuerpo }) {
  return new Document({
    creator: 'Cielo Medina',
    title: titulo,
    numbering: {
      config: [
        { reference: 'vinetas', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 240 } } } }] },
        { reference: 'pasos', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 300 } } } }] },
      ],
    },
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 22, color: '000000' }, paragraph: { widowControl: true } },
        heading1: { run: { font: 'Calibri', size: 32, bold: true, color: '000000' }, paragraph: { keepNext: true } },
        heading2: { run: { font: 'Calibri', size: 26, bold: true, color: '000000' }, paragraph: { keepNext: true } },
        heading3: { run: { font: 'Calibri', size: 23, bold: true, color: '000000' }, paragraph: { keepNext: true } },
      },
    },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1134, bottom: 1134, left: 1134, header: 567, footer: 567 } } },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'C9D2DA' } },
                children: [new TextRun({ text: encabezado, size: 16 })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Página ', size: 16, color: '5B6875' }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '5B6875' }),
                  new TextRun({ text: ' de ', size: 16, color: '5B6875' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '5B6875' }),
                ],
              }),
            ],
          }),
        },
        children: cuerpo,
      },
    ],
  })
}

const URL_TIENDA = 'https://sky-import-jet.vercel.app'
const URL_PANEL = `${URL_TIENDA}/admin/acceso`

// ═══════════════════════════════════════════════════ MANUAL DE USUARIO

function manualUsuario() {
  figuras = 0
  return documento({
    titulo: 'Manual de Usuario del Administrador — Sky Import',
    encabezado: 'Sky Import — Manual de Usuario del Administrador',
    cuerpo: [
      ...portada({ titulo1: 'MANUAL DE USUARIO', titulo2: 'DEL ADMINISTRADOR', norma: 'Panel de administración  ·  Versión impresa' }),
      ...control('Primera versión: acceso, tablero, productos y variantes, precios, cupones, pedidos, cuentas, solución de problemas y guion del manual interactivo.'),

      // ─────────────────────────────── 1
      h1('1. Introducción'),
      h2('1.1 Propósito'),
      p('Este manual explica, paso a paso, cómo operar el panel de administración de Sky Import: entrar con la cuenta asignada, mantener el catálogo, actualizar precios y tasa de cambio, crear cupones, dar seguimiento a los pedidos y gestionar las cuentas del personal.'),
      h2('1.2 A quién está dirigido'),
      p('Está escrito para el personal de Sky Import que administra la tienda. No hace falta saber programar: basta con manejar un navegador web.'),
      p('El manual de usuario se elabora **solo para el administrador**, como indicó el docente: el cliente de la tienda no crea cuenta, no inicia sesión y realiza su recorrido —consultar el catálogo, armar su PC y enviar el pedido por WhatsApp— con las indicaciones que la propia página le muestra. Ese recorrido se resume en el capítulo 10 para que el administrador sepa de dónde vienen los pedidos que recibe.'),
      h2('1.3 Perfiles del panel'),
      tabla(
        ['Perfil', 'Qué puede hacer'],
        [
          ['Administrador', 'Gestiona productos, variantes, stock, precios, tasa de cambio, cupones y el seguimiento de pedidos. Cambia su propia contraseña.'],
          ['Moderador', 'Todo lo anterior y, además, crea cuentas de administrador, restablece contraseñas ajenas, retira o devuelve el acceso al panel, borra cuentas de administrador y elimina pedidos.'],
        ],
        [2200, 7426],
      ),
      espacio(),
      p('Las reglas de seguridad de cada perfil se detallan en el **Manual de Seguridad del Sistema**, que acompaña a este documento.'),
      h2('1.4 Documentos relacionados'),
      bullet('Especificación de Requisitos de Software (SRS) de Sky Import, versión 2.3.'),
      bullet('Manual de Seguridad del Sistema de Sky Import, versión 1.0.'),
      h2('1.5 Convenciones'),
      bullet('Los nombres de botones, menús y campos aparecen en **negrita**, tal como se leen en pantalla.'),
      bullet('Los recuadros con borde azul contienen advertencias importantes.'),
      bullet('Las capturas corresponden al panel publicado. Los nombres de usuario que aparecen en ellas son cuentas temporales de prueba, creadas y eliminadas durante la verificación del sistema.'),

      // ─────────────────────────────── 2
      h1('2. Requisitos para usar el panel'),
      tabla(
        ['Elemento', 'Requisito'],
        [
          ['Dispositivo', 'Computadora, tableta o teléfono. El panel se adapta a pantallas pequeñas, aunque para cargar productos se recomienda una computadora.'],
          ['Navegador', 'Versión actual de Google Chrome, Microsoft Edge, Mozilla Firefox o Safari.'],
          ['Conexión', 'Internet. El panel lee y guarda los datos en la base de datos en línea; sin conexión no puede operar.'],
          ['Dirección', URL_PANEL],
          ['Cuenta', 'Usuario y contraseña entregados por el moderador. Las cuentas son personales.'],
        ],
        [2200, 7426],
      ),

      // ─────────────────────────────── 3
      h1('3. Acceso al panel'),
      h2('3.1 Iniciar sesión'),
      ...pasos([
        `Abrir el navegador e ingresar a **${URL_PANEL}**. También se puede escribir la dirección de la tienda seguida de /admin: el sistema redirige a la pantalla de acceso.`,
        'Escribir el nombre de **Usuario** (no es un correo electrónico; las mayúsculas no importan).',
        'Escribir la **Contraseña**.',
        'Pulsar **Entrar**. Si los datos son correctos, se abre el **Tablero**.',
      ]),
      ...captura('acceso.png', 'Pantalla de acceso al panel de administración.', { ancho: 560 }),
      h2('3.2 Mensajes que pueden aparecer'),
      tabla(
        ['Mensaje', 'Qué significa y qué hacer'],
        [
          ['Completá usuario y contraseña.', 'Quedó un campo vacío. Completarlo y volver a pulsar Entrar.'],
          ['Usuario o contraseña incorrectos.', 'Alguno de los dos datos no coincide. Por seguridad, el sistema no dice cuál. Revisar mayúsculas de la contraseña y el teclado.'],
          ['Tu acceso al panel fue retirado. Pedile al moderador que te lo devuelva.', 'La cuenta existe, pero el moderador le retiró el acceso. Solo él puede devolverlo.'],
          ['Esta cuenta no tiene permisos de administración.', 'La cuenta no figura como administradora de la tienda. Consultar al moderador.'],
        ],
        [3400, 6226],
      ),
      espacio(),
      ...captura('acceso-error.png', 'Mensaje genérico ante usuario o contraseña incorrectos.', { ancho: 520 }),
      h2('3.3 Olvidé mi contraseña'),
      p('El sistema no envía correos de recuperación. Si un administrador pierde su contraseña, debe pedirle al **moderador** que se la restablezca desde **Configuración** (ver 9.3). Luego conviene cambiarla por una propia (ver 9.2).'),
      h2('3.4 Cerrar sesión'),
      p('En la parte inferior del menú lateral, el recuadro **Sesión** muestra el usuario conectado. Pulsar **Salir** al terminar, sobre todo en equipos compartidos. El botón **Ver tienda** abre la tienda pública sin cerrar la sesión.'),

      // ─────────────────────────────── 4
      h1('4. Recorrido general y tablero'),
      h2('4.1 Menú lateral'),
      tabla(
        ['Opción', 'Para qué sirve'],
        [
          ['Tablero', 'Resumen del estado de la tienda: pedidos por atender, piezas publicadas, alertas de stock, tasa vigente y últimos pedidos.'],
          ['Productos', 'Alta, edición, variantes, stock y visibilidad de cada pieza.'],
          ['Pedidos', 'Seguimiento de los pedidos registrados desde el checkout.'],
          ['Cupones', 'Códigos de descuento que el cliente escribe al finalizar la compra.'],
          ['Precios', 'Tasa de cambio del dólar a guaraníes y reales, y umbral de últimas unidades.'],
          ['Configuración', 'Datos de la cuenta, cambio de contraseña y, para el moderador, gestión de usuarios.'],
        ],
        [2200, 7426],
      ),
      h2('4.2 Tablero'),
      ...captura('admin.png', 'Tablero con indicadores, stock que necesita atención y últimos pedidos.'),
      tabla(
        ['Indicador', 'Cómo interpretarlo'],
        [
          ['Pedidos por atender', 'Pedidos que todavía no se entregaron ni se cancelaron.'],
          ['Piezas en catálogo', 'Cantidad de productos cargados y cuántos están visibles en la tienda.'],
          ['Alertas de stock', 'Piezas en o por debajo del umbral de últimas unidades, y cuántas están agotadas.'],
          ['Importe de pedidos no cancelados', 'Suma de los últimos 50 pedidos no cancelados. No acredita ventas cobradas: el cobro se coordina por WhatsApp, fuera del sistema.'],
          ['Tasa vigente', 'Guaraníes por dólar usados en toda la tienda. El enlace cambiar lleva a Precios.'],
        ],
        [3000, 6626],
      ),
      espacio(),
      aviso('Importante', 'Si el tablero muestra un aviso de error de consulta, no significa que la tienda esté vacía. Reintentar y comprobar la conexión antes de volver a cargar productos o modificar datos.'),

      // ─────────────────────────────── 5
      h1('5. Productos, variantes y stock'),
      h2('5.1 Listado de productos'),
      p('La opción **Productos** muestra todas las piezas con su código, precio en dólares, unidades disponibles y si están visibles. Desde aquí se crea una pieza nueva o se abre una existente para editarla.'),
      ...captura('admin_productos_recorte.png', 'Listado de productos del panel (primeras filas).'),
      h2('5.2 Crear una pieza'),
      ...pasos([
        'En **Productos**, pulsar **Nueva pieza**.',
        'En **Identidad**, completar **Nombre**, **Marca**, **Modelo** y **Categoría**. El **Código de referencia** (por ejemplo SI-VGA-0112) es el que se dicta por teléfono y viaja en el mensaje de WhatsApp.',
        'Completar el **Slug**: es la dirección de la ficha en la tienda (por ejemplo geforce-rtx-5080-16gb). Una vez publicada la pieza, no conviene cambiarlo porque rompe los enlaces ya compartidos.',
        'En **Precio y stock**, escribir el **Precio en dólares**. Guaraníes y reales se calculan solos con la tasa vigente.',
        'Opcional: **Precio anterior**. Si es mayor que el actual, la tienda muestra la oferta y calcula el porcentaje.',
        'Escribir las **Unidades** disponibles. Con 0 la pieza aparece agotada; no existe un campo «agotado» aparte.',
        'Opcional: **Umbral de aviso** propio de la pieza. Vacío usa el umbral general definido en Precios.',
        'Escribir la **Descripción** en **Español** y en **Portugués**. La tienda es bilingüe: si el portugués queda vacío, el cliente brasileño ve el hueco.',
        'En **Publicación**, marcar **Visible en la tienda** y, si corresponde, **Destacada en la portada** o **Llegada reciente**.',
        'Pulsar **Crear pieza**.',
      ]),
      ...captura('admin_productos_nuevo.png', 'Formulario de alta de una pieza.', { altoMax: 620 }),
      aviso('Ficha técnica y compatibilidad', 'Los datos técnicos que usa el configurador «Arma tu PC» (zócalo, tipo de memoria, consumo, medidas) se cargan desde el catálogo del proyecto y no se editan como texto libre en el panel. Así se evita que un error de tipeo apruebe una combinación incompatible.'),
      h2('5.3 Editar una pieza'),
      ...pasos([
        'En **Productos**, abrir la pieza.',
        'Cambiar los campos necesarios y guardar.',
        'Volver a abrir la ficha para comprobar que los valores quedaron guardados.',
        'Abrir la pieza en la tienda (**Ver tienda**) para confirmar el precio en las tres monedas.',
      ]),
      h2('5.4 Variantes'),
      p('Una variante es una versión de la misma pieza que cambia en algún atributo —por ejemplo, capacidad o color— con su propio código, foto, precio y stock. Dentro de la ficha de la pieza se agregan, editan o desactivan variantes.'),
      bullet('**Sin variantes activas**, el stock que vale es el de la pieza.'),
      bullet('**Con variantes activas**, se edita el stock de cada variante; el catálogo, el listado y las alertas suman sus unidades.'),
      bullet('Si el cliente elige una combinación que no existe, la tienda no le permite comprarla.'),
      h2('5.5 Ocultar una pieza'),
      p('Para retirar una pieza de la tienda sin perder sus datos, desmarcar **Visible en la tienda** y guardar. Deja de mostrarse al actualizarse la tienda. Es preferible a borrarla, porque conserva el historial de los pedidos que la incluyen.'),

      // ─────────────────────────────── 6
      h1('6. Precios y tasa de cambio'),
      p('Todos los precios se cargan en **dólares**. Guaraníes y reales se derivan de la tasa que se define aquí y se redondean para vitrina: al millar en guaraníes y al décimo en reales. Cambiar la tasa actualiza la tienda entera y los mensajes de WhatsApp.'),
      ...captura('admin_precios.png', 'Pantalla de precios, tasa de cambio y umbrales comerciales.'),
      h2('6.1 Actualizar la tasa'),
      ...pasos([
        'Ir a **Precios**.',
        'En **Guaraníes por dólar**, escribir la tasa sin puntos de miles (por ejemplo 7400).',
        'En **Reales por dólar**, escribir la tasa con coma decimal (por ejemplo 5,39).',
        'Actualizar el **Mes de referencia** (formato AAAA-MM). Se muestra junto a los importes para que el cliente sepa que no es una cotización en vivo.',
        'Pulsar **Guardar tasa** y revisar un producto en la tienda para confirmar la conversión.',
      ]),
      p('La casilla **Marcar como actualización automática** solo cambia el rótulo: mientras no haya una fuente de cotización conectada, el valor lo sigue poniendo esta pantalla.'),
      h2('6.2 Umbral de últimas unidades'),
      p('En **Umbrales comerciales**, el **Aviso de últimas unidades** define a partir de qué cantidad una pieza muestra «últimas unidades» en la tienda y aparece en las alertas del tablero. Pulsar **Guardar umbrales**.'),

      // ─────────────────────────────── 7
      h1('7. Cupones de descuento'),
      p('El cliente escribe el código en el checkout y la tienda le devuelve el descuento ya calculado. El listado completo de cupones es exclusivo del panel: la tienda pública solo puede consultar si el código que escribió el cliente es válido.'),
      ...captura('admin_cupones.png', 'Listado de cupones con descuento, mínimo, usos, vencimiento y estado.'),
      h2('7.1 Crear o editar un cupón'),
      ...pasos([
        'Ir a **Cupones** y pulsar **Nuevo cupón** (o **Editar** en uno existente).',
        'Escribir el **Código** que dictará el cliente (por ejemplo SKY2026).',
        'Elegir el tipo de descuento: **porcentaje** o **monto fijo**, y su valor.',
        'Opcional: **compra mínima**, **fecha de vencimiento** y **límite de usos**.',
        'Dejar el cupón **habilitado** y guardar.',
        'Probar el código en el checkout de la tienda con un carrito que cumpla el mínimo, y otro que no, para confirmar que se acepta y se rechaza cuando corresponde.',
      ]),
      p('El contador de **Usos** aumenta con cada pedido registrado. Aunque dos clientes usen el último cupón disponible al mismo tiempo, la base de datos solo deja pasar uno.'),
      h2('7.2 Desactivar o eliminar'),
      p('Para pausar una promoción, editar el cupón y deshabilitarlo. **Eliminar** lo borra definitivamente; los pedidos que ya lo usaron conservan el descuento aplicado.'),

      // ─────────────────────────────── 8
      h1('8. Pedidos'),
      p('Un pedido se registra cuando el cliente completa el checkout de la tienda: el sistema recalcula precios, valida el stock y el cupón, guarda el pedido y **reserva las unidades** antes de abrir WhatsApp. El pedido entra con estado **Iniciado por WhatsApp**.'),
      ...captura('admin_pedidos.png', 'Listado de pedidos del panel.', { altoMax: 520 }),
      h2('8.1 Estados de un pedido'),
      tabla(
        ['Estado', 'Significado', 'Efecto sobre el stock'],
        [
          ['Iniciado por WhatsApp', 'El cliente completó el checkout. Abrir WhatsApp no prueba que haya enviado el mensaje ni pagado.', 'Unidades reservadas.'],
          ['Confirmado', 'Se acordó la venta con el cliente por WhatsApp.', 'Sigue reservado.'],
          ['Preparando', 'El pedido se está armando o empaquetando.', 'Sigue reservado.'],
          ['Entregado', 'El cliente recibió el pedido. Es un estado final: no admite cambios.', 'Las unidades quedan vendidas.'],
          ['Cancelado', 'La venta no se concretó.', 'Las unidades vuelven al stock una sola vez.'],
        ],
        [2200, 4600, 2826],
      ),
      h2('8.2 Atender un pedido'),
      ...pasos([
        'Ir a **Pedidos** y abrir el pedido. El detalle muestra cliente, zona de entrega, piezas, códigos, cantidades, cupón e importes tal como se registraron.',
        'Al recibir el mensaje de WhatsApp, verificar que el número de pedido coincida.',
        'Cambiar el estado a **Confirmado** cuando se acuerde la venta, y a **Preparando** cuando se arme.',
        'Usar las **notas** internas para dejar constancia de acuerdos (forma de pago, horario, observaciones).',
        'Marcar **Entregado** solo cuando el cliente haya recibido el pedido.',
      ]),
      h2('8.3 Cancelar y reabrir'),
      bullet('**Cancelar** devuelve las unidades al stock. Repetir la cancelación no las devuelve dos veces.'),
      bullet('**Reabrir** un pedido cancelado vuelve a exigir stock. Si ya no alcanza, el sistema rechaza la operación completa y no deja el stock en negativo.'),
      bullet('Un pedido que el cliente nunca concretó debe cancelarse para liberar las unidades reservadas.'),
      h2('8.4 Eliminar un pedido (solo moderador)'),
      p('El borrado exige escribir el número del pedido para confirmar y elimina también sus líneas. Para una cancelación comercial normal se recomienda usar el estado **Cancelado**, que conserva el registro. Eliminar un pedido entregado no repone stock; eliminar uno pendiente sí devuelve sus unidades.'),

      // ─────────────────────────────── 9
      h1('9. Configuración y cuentas'),
      h2('9.1 Mi cuenta'),
      p('Muestra el usuario, el nombre completo y el rol de la cuenta conectada. En la esquina superior derecha aparece la etiqueta del rol.'),
      ...captura('configuracion-administrador.png', 'Configuración vista por un administrador: datos de la cuenta y cambio de contraseña.', { altoMax: 480 }),
      h2('9.2 Cambiar la propia contraseña'),
      ...pasos([
        'Ir a **Configuración** → **Cambiar contraseña**.',
        'Escribir la **Contraseña actual**.',
        'Escribir la **Nueva contraseña** (entre 12 y 128 caracteres) y repetirla en **Repetir contraseña**.',
        'Pulsar **Cambiar contraseña**. El sistema verifica la contraseña actual antes de aceptar la nueva.',
      ]),
      p('Se recomienda usar una frase fácil de recordar y difícil de adivinar, que no se use en ningún otro sitio. Las reglas completas están en el Manual de Seguridad.'),
      h2('9.3 Gestión de usuarios (solo moderador)'),
      ...captura('configuracion-moderador.png', 'Configuración vista por el moderador: gestión de usuarios y alta de cuentas.', { altoMax: 620 }),
      negrita('Crear un administrador'),
      ...pasos([
        'En **Crear usuario**, completar **Usuario** (se guarda en minúsculas), **Nombre completo** y una **Contraseña** inicial de al menos 12 caracteres.',
        'Pulsar **Crear usuario**. Aparece el aviso «Administrador creado. Ya puede ingresar con su usuario y contraseña».',
        'Entregar los datos a la persona por un medio privado y pedirle que cambie la contraseña en su primer ingreso.',
      ]),
      negrita('Restablecer la contraseña de un administrador'),
      p('En la fila del usuario, pulsar **Restablecer clave**, escribir la nueva contraseña y confirmar. No se puede restablecer la clave de un moderador ni la propia por esta vía (la propia se cambia en 9.2).'),
      negrita('Retirar o devolver el acceso'),
      p('Cuando alguien deja de trabajar en la tienda, pulsar **Retirar acceso** en su fila. La columna **Estado** pasa a indicar que el acceso fue retirado y la persona queda fuera del panel de inmediato, aunque tenga una sesión abierta. La cuenta no se borra: con **Devolver acceso** vuelve a entrar con la contraseña que ya tenía. Nadie puede retirarse el acceso a sí mismo ni retirárselo a un moderador.'),
      negrita('Borrar una cuenta'),
      p('Si la persona no va a volver, la cuenta se puede borrar para siempre. A diferencia de retirar el acceso, esto no se deshace.'),
      ...pasos([
        'En la fila del usuario, pulsar **Borrar**. Debajo de la tabla aparece «Borrar la cuenta de …».',
        'Escribir el nombre de usuario en el campo de confirmación. Mientras no coincida, **Borrar definitivamente** queda deshabilitado.',
        'Pulsar **Borrar definitivamente**. Aparece el aviso «Se borró la cuenta de …» y la fila desaparece de la tabla.',
      ]),
      ...captura('borrar-cuenta.png', 'Confirmación del borrado: el botón se habilita al escribir el usuario.', { altoMax: 560 }),
      p('El usuario y su contraseña dejan de existir y el nombre queda libre para una cuenta nueva. Lo que esa persona hizo en la tienda sigue registrado en la bitácora de auditoría. Nadie puede borrarse a sí mismo ni borrar a un moderador.'),

      // ─────────────────────────────── 10
      h1('10. De dónde vienen los pedidos: el recorrido del cliente'),
      p('El cliente usa la tienda pública en ' + URL_TIENDA + ' sin crear cuenta. Conocer su recorrido ayuda a interpretar lo que llega al panel.'),
      tabla(
        ['Paso del cliente', 'Qué ocurre en el sistema'],
        [
          ['Elige idioma (ES / PT) y moneda (Gs., US$, R$)', 'La tienda cambia sin recargar la página. Los precios se derivan de la tasa del panel.'],
          ['Busca y filtra en el Catálogo', 'Ve precio, stock y variantes leídos de la base de datos.'],
          ['Usa «Arma tu PC»', 'El configurador compara zócalo, memoria, consumo y medidas y avisa las incompatibilidades.'],
          ['Compra directa desde la ficha', 'Se arma un mensaje de WhatsApp de una sola pieza. No crea pedido ni descuenta stock.'],
          ['Carrito y Checkout', 'Completa datos de entrega, zona y cupón. El sistema registra el pedido, reserva stock y abre WhatsApp con el mensaje completo.'],
          ['Falla técnica al registrar', 'Puede continuar por WhatsApp sin registro, sujeto a confirmación comercial. Si el problema es falta de stock, el pedido se bloquea.'],
        ],
        [3600, 6026],
      ),
      espacio(),
      aviso('El sistema no cobra', 'Sky Import no integra tarjetas, pasarelas, códigos QR ni transferencias automáticas. El pago y la factura se coordinan con el cliente por WhatsApp. El panel registra el seguimiento comercial, no el cobro.'),

      // ─────────────────────────────── 11
      h1('11. Solución de problemas'),
      tabla(
        ['Situación', 'Causa probable', 'Qué hacer'],
        [
          ['No puedo entrar y la contraseña es correcta', 'El acceso fue retirado o la cuenta no es administradora.', 'Leer el mensaje exacto (3.2) y consultar al moderador.'],
          ['El panel no carga datos o muestra error de consulta', 'Sin internet, o la base de datos no responde.', 'Comprobar la conexión y reintentar. Si persiste, avisar al responsable técnico (ver Manual de Seguridad, capítulo de disponibilidad).'],
          ['Cambié un precio y la tienda muestra el anterior', 'La tienda se regenera cada pocos minutos y el navegador puede guardar una copia.', 'Esperar unos minutos y recargar la página.'],
          ['Un producto no aparece en la tienda', 'No está marcado como visible.', 'Abrir la pieza, marcar Visible en la tienda y guardar.'],
          ['El cupón es rechazado', 'Venció, alcanzó el límite de usos, está deshabilitado o el carrito no llega al mínimo.', 'Revisar el cupón en el panel.'],
          ['No puedo reabrir un pedido cancelado', 'Ya no hay stock suficiente.', 'Reponer stock y volver a intentar.'],
          ['No puedo cambiar el estado de un pedido', 'Está Entregado, que es un estado final.', 'Registrar la situación en las notas del pedido.'],
          ['Olvidé la contraseña', 'El sistema no envía correos.', 'Pedir al moderador que la restablezca (9.3).'],
        ],
        [2800, 3200, 3626],
      ),

      // ─────────────────────────────── 12
      h1('12. Glosario'),
      tabla(
        ['Término', 'Definición'],
        [
          ['Panel', 'Área privada de administración de la tienda.'],
          ['Checkout', 'Pantalla donde el cliente completa los datos de entrega y confirma el pedido.'],
          ['SKU / Código de referencia', 'Identificador único de una pieza o variante (por ejemplo SI-CPU-0203).'],
          ['Slug', 'Parte final de la dirección web de una ficha de producto.'],
          ['Variante', 'Versión de una pieza con atributos, foto, código y stock propios.'],
          ['Tasa de cambio', 'Guaraníes y reales por dólar que la tienda usa para convertir precios.'],
          ['Umbral de aviso', 'Cantidad a partir de la cual una pieza se marca como «últimas unidades».'],
          ['Moderador', 'Rol con permisos sobre las cuentas del personal y el borrado de pedidos.'],
        ],
        [2800, 6826],
      ),

      // ─────────────────────────────── Anexo
      h1('Anexo A. Guion del manual de usuario interactivo'),
      p('El programa de la asignatura contempla un manual de usuario interactivo. El docente sugirió resolverlo con un video que muestre cómo se hace la compra y cómo la ve el administrador. Este es el guion propuesto, de unos cinco minutos:'),
      tabla(
        ['Tiempo', 'Escena', 'Qué mostrar'],
        [
          ['0:00 – 0:30', 'Presentación', 'Portada de la tienda, cambio de idioma y de moneda.'],
          ['0:30 – 1:30', 'Catálogo y ficha', 'Búsqueda sin tildes, filtros, selección de una variante y precio en tres monedas.'],
          ['1:30 – 2:15', 'Arma tu PC', 'Una combinación compatible y otra incompatible con su aviso.'],
          ['2:15 – 3:00', 'Carrito y checkout', 'Agregar piezas, aplicar un cupón y llegar al mensaje armado de WhatsApp.'],
          ['3:00 – 4:15', 'Panel', 'Acceso, tablero, el pedido recién registrado con estado Iniciado por WhatsApp y su cambio a Confirmado.'],
          ['4:15 – 5:00', 'Cierre', 'Actualizar la tasa de cambio y verla reflejada en la tienda. Cerrar sesión.'],
        ],
        [1500, 2200, 5926],
      ),
      espacio(),
      p('Para grabarlo se recomienda usar datos y cupones preparados para la demostración, y cancelar al final el pedido de prueba para devolver las unidades al stock.'),
    ],
  })
}

// ═══════════════════════════════════════════════════ MANUAL DE SEGURIDAD

/** Bloque de código: monoespaciada sobre fondo gris, como los scripts del ejemplo de la cátedra. */
function codigo(texto) {
  return new Table({
    columnWidths: [W],
    width: { size: W, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F3F5F7' },
            borders: Object.fromEntries(['top', 'bottom', 'left', 'right'].map((s) => [s, { style: BorderStyle.SINGLE, size: 4, color: 'D9D9D9' }])),
            margins: { top: 100, bottom: 100, left: 160, right: 160 },
            children: texto.split('\n').map(
              (l) => new Paragraph({ spacing: { after: 0, line: 240 }, children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17 })] }),
            ),
          }),
        ],
      }),
    ],
  })
}

function manualSeguridad() {
  figuras = 0
  return documento({
    titulo: 'Manual de Seguridad del Sistema — Sky Import',
    encabezado: 'Sky Import — Manual de Seguridad del Sistema',
    cuerpo: [
      ...portada({
        titulo1: 'MANUAL DE SEGURIDAD',
        titulo2: 'DEL SISTEMA',
        norma: 'Políticas de seguridad, control de acceso (RBAC), auditoría y respaldos',
        extra: [
          ['Hito Académico / Entrega', 'Hito 3 — Documentación de la Unidad III (Seguridad)'],
          ['Motor de Base de Datos', 'PostgreSQL administrado por Supabase (modelo relacional, cliente/servidor)'],
          ['Estándares de Referencia', 'Sommerville cap. 14 (Security Engineering), SWEBOK V4, ISO/IEC 27001 / 27002, OWASP Top 10'],
        ],
      }),
      ...control('Primera versión: política explícita y principios de Sommerville, RBAC con matriz por tabla e implementación en PostgreSQL, contraseñas y sesiones, bitácora de auditoría con disparadores, respaldos verificados, validación de entradas, incidentes y lista de cotejo.'),

      // ═══════════════════════════════ 1
      h1('1. Introducción y Política Explícita de Seguridad'),
      p('El presente Manual de Seguridad es el documento normativo y técnico para la protección de los activos de información de Sky Import, tienda en línea de componentes para PC de Ciudad del Este. La seguridad no se trata como un agregado posterior al desarrollo, sino como una característica de la arquitectura: este manual establece los controles lógicos y procedimentales que garantizan la **confidencialidad**, la **integridad** y la **disponibilidad** de los datos operados en una arquitectura cliente/servidor con base de datos relacional PostgreSQL.'),
      h2('1.1 Propósito y Alcance'),
      p('El objetivo de este manual es normar la administración de usuarios y roles, la compartimentación de privilegios sobre los datos, la política de contraseñas y sesiones, la auditoría de transacciones, los respaldos y la respuesta ante incidentes.'),
      p('Abarca la tienda pública, el panel de administración, la base de datos y los servicios en los que se apoya: **Vercel** (servidor de la aplicación y HTTPS), **Supabase** (autenticación y PostgreSQL) y **GitHub** (código fuente). No abarca el cobro, que se coordina fuera del sistema por WhatsApp.'),
      p('Está dirigido al **moderador** y al **responsable técnico** (equivalentes al administrador de base de datos), al equipo de desarrollo, a los **administradores** de la tienda —que deben conocer las políticas de contraseñas y uso del panel— y a los auditores técnicos y docente evaluador.'),
      h2('1.2 Principios de Diseño de Seguridad (Lineamientos de Sommerville)'),
      p('La arquitectura de seguridad del sistema se fundamenta en los lineamientos de ingeniería de seguridad de Ian Sommerville. La tabla indica cómo se cumple cada uno en Sky Import:'),
      tabla(
        ['Lineamiento', 'Aplicación en Sky Import'],
        [
          ['1. Política explícita de seguridad', 'Este manual define qué se protege (capítulo 1.3) antes de describir cómo. Las decisiones quedan registradas en docs/adr (010, 011, 013, 014).'],
          ['2. Evitar un solo punto de falla (defensa en profundidad)', 'Cada permiso se comprueba en la aplicación y otra vez en la base de datos con políticas RLS. Si la interfaz fallara, la base sigue rechazando la operación.'],
          ['3. Seguridad en caso de falla (fail-safe)', 'Ante error de la base, la tienda muestra el catálogo de respaldo pero no registra pedidos ni abre el panel. Un pedido sin stock se revierte por completo. Una cuenta sin rol reconocido nunca es moderador.'],
          ['4. Balance entre seguridad y usabilidad', 'Contraseñas por longitud (12 caracteres o más) en lugar de reglas de símbolos que incentivan anotarlas. Mensajes de error claros para el personal que ya demostró su contraseña.'],
          ['5. Registro de acciones del usuario (logging)', 'Bitácora de auditoría inalterable alimentada por disparadores: quién, qué tabla, qué fila, valores anteriores y nuevos, y cuándo (capítulo 3).'],
          ['6. Compartimentación de activos (menor privilegio)', 'El visitante solo lee lo público. El administrador opera la tienda. Solo el moderador gestiona cuentas. La clave de servicio nunca sale del servidor.'],
          ['7. Validación estricta de todas las entradas', 'Consultas parametrizadas, validación en el servidor y restricciones CHECK en la base. El cliente no envía importes: se recalculan en la base (capítulo 5).'],
          ['8. Diseño para la recuperabilidad', 'Respaldo lógico verificado mediante restauración en una base aislada. Las cuentas se suspenden, no se borran, para poder revertir un error (capítulo 4).'],
        ],
        [3200, 6426],
      ),
      espacio(),
      aviso('Directriz de cátedra: arquitectura en capas', 'La seguridad de la interfaz es insuficiente si no se refuerza en el motor de base de datos. En Sky Import, PostgreSQL aplica sus propios controles de acceso (RLS en las 9 tablas de negocio), restricciones de integridad (17 restricciones CHECK, claves foráneas y únicas) y la bitácora, con independencia de la aplicación.'),
      h2('1.3 Activos de Información'),
      tabla(
        ['Activo', 'Dónde reside', 'Sensibilidad'],
        [
          ['Datos de clientes en pedidos (nombre, teléfono, zona y dirección de entrega)', 'Tablas orders y order_items', 'Alta: datos personales'],
          ['Cuentas del personal y contraseñas', 'Supabase Auth y tabla admin_users', 'Alta'],
          ['Clave de servicio de Supabase', 'Variables de entorno del servidor', 'Crítica: salta todas las políticas'],
          ['Catálogo, precios, stock, tasa y cupones', 'Tablas products, product_variants, settings, coupons', 'Media: afectan lo que se cobra'],
          ['Bitácora de auditoría', 'Tabla audit_log', 'Alta: evidencia ante incidentes'],
          ['Respaldos', 'Almacenamiento privado del responsable técnico', 'Alta: contienen todo lo anterior'],
        ],
        [3800, 3300, 2526],
      ),
      h2('1.4 Amenazas y Controles'),
      tabla(
        ['Amenaza', 'Control implementado'],
        [
          ['Acceso no autorizado al panel', 'Supabase Auth, pertenencia a admin_users y acceso no retirado, verificados en cada petición.'],
          ['Enumeración de usuarios', 'Mensaje único «Usuario o contraseña incorrectos» para usuario inexistente y contraseña errónea.'],
          ['Contraseñas débiles', 'Entre 12 y 128 caracteres, verificado en el servidor.'],
          ['Ex empleado conserva acceso', 'Retiro de acceso inmediato, comprobado también por is_admin() en la base.'],
          ['Lectura de pedidos, cupones o cuentas desde la tienda', 'RLS: el visitante anónimo no tiene política de lectura sobre esas tablas.'],
          ['Manipulación de precios desde el navegador', 'place_order recalcula importes en la base; el cliente solo envía piezas y cantidades.'],
          ['Sobreventa y carrera por el último cupón', 'Reserva de stock y bloqueo de la fila del cupón en la misma transacción.'],
          ['Inyección SQL', 'Consultas parametrizadas de PostgREST y funciones con parámetros tipados; ninguna sentencia se arma concatenando texto.'],
          ['Clickjacking', 'Cabecera X-Frame-Options: SAMEORIGIN.'],
          ['Repudio o cambios sin rastro', 'Bitácora de auditoría inalterable.'],
          ['Pérdida de datos', 'Respaldo verificado por restauración.'],
        ],
        [3400, 6226],
      ),
      h2('1.5 Arquitectura de Seguridad en Capas'),
      tabla(
        ['Capa', 'Componente', 'Responsabilidad'],
        [
          ['Transporte', 'Vercel (HTTPS / TLS)', 'Cifra toda comunicación entre navegador y servidor.'],
          ['Aplicación', 'Next.js: proxy y guardia del panel', 'Renueva la sesión solo en /admin y valida al usuario con getUser, su pertenencia y su estado en cada petición.'],
          ['Identidad', 'Supabase Auth', 'Guarda las contraseñas con hash irreversible y emite los tokens de sesión.'],
          ['Datos', 'PostgreSQL con RLS', 'Políticas por tabla; la escritura exige is_admin().'],
          ['Registro', 'Disparadores de auditoría', 'Graban cada inserción, modificación y borrado en audit_log.'],
        ],
        [1700, 3200, 4726],
      ),
      espacio(),
      ...figura(join(SRS, 'componentes.png'), 'Diagrama de componentes del sistema (tomado del SRS).', { ancho: 560, altoMax: 500 }),

      // ═══════════════════════════════ 2
      h1('2. Control de Acceso Basado en Roles (RBAC)'),
      p('El modelo de seguridad adopta el control de acceso basado en roles: los permisos no se otorgan persona por persona, sino a roles que representan funciones de la tienda. En PostgreSQL esto se implementa con los roles de conexión de Supabase (anon, authenticated, service_role) combinados con políticas RLS que distinguen al administrador vigente mediante la función is_admin(), y con el rol de moderador guardado en app_metadata.panel_role, un campo que solo la administración de Supabase puede escribir.'),
      h2('2.1 Roles del Sistema'),
      tabla(
        ['Rol', 'Rol de base de datos', 'Cómo se obtiene', 'Autenticación'],
        [
          ['Visitante / cliente', 'anon', 'Cualquier persona que abre la tienda.', 'Ninguna: no existen cuentas de cliente.'],
          ['Administrador', 'authenticated + fila vigente en admin_users', 'El moderador crea la cuenta en Configuración.', 'Usuario y contraseña personal.'],
          ['Moderador', 'authenticated + admin_users + panel_role = moderator', 'Asignado en Supabase. El panel no crea moderadores.', 'Usuario y contraseña personal.'],
          ['Servidor', 'service_role', 'Solo acciones del servidor ya autorizadas para el moderador.', 'Clave de servicio en variable de entorno.'],
        ],
        [1800, 2600, 2900, 2326],
      ),
      h2('2.2 Matriz de Control de Acceso y Permisos DML'),
      p('Matriz formal de privilegios sobre las tablas de la base de datos:'),
      tabla(
        ['Tabla', 'Visitante (anon)', 'Administrador', 'Moderador'],
        [
          ['products, product_variants, categories', 'SELECT (solo activos)', 'SELECT, INSERT, UPDATE, DELETE', 'SELECT, INSERT, UPDATE, DELETE'],
          ['settings, shipping_zones', 'SELECT', 'SELECT, INSERT, UPDATE, DELETE', 'SELECT, INSERT, UPDATE, DELETE'],
          ['coupons', 'Sin acceso (solo validate_coupon)', 'SELECT, INSERT, UPDATE, DELETE', 'SELECT, INSERT, UPDATE, DELETE'],
          ['orders, order_items', 'Sin acceso (solo place_order)', 'SELECT, UPDATE', 'SELECT, UPDATE, DELETE (delete_order)'],
          ['admin_users', 'Sin acceso', 'SELECT', 'SELECT; alta, restablecimiento, retiro y borrado vía servidor'],
          ['audit_log', 'Sin acceso', 'SELECT', 'SELECT'],
          ['Esquema (DDL)', 'Sin acceso', 'Sin acceso', 'Sin acceso: las migraciones se aplican por el responsable técnico'],
        ],
        [2700, 2200, 2300, 2426],
      ),
      espacio(),
      p('Nadie, en ningún rol de la aplicación, puede modificar ni borrar registros de audit_log.'),
      h2('2.3 Implementación Física en PostgreSQL'),
      p('Extracto real de las migraciones del proyecto (supabase/migrations). La seguridad por fila se activa en cada tabla; la escritura exige un administrador vigente; las únicas operaciones públicas son dos funciones con permisos explícitos:'),
      codigo(`-- 1. Seguridad por fila activada en las tablas de negocio
alter table public.products  enable row level security;
alter table public.coupons   enable row level security;
alter table public.orders    enable row level security;
-- (… las 9 tablas públicas y audit_log)

-- 2. Administrador vigente: pertenencia y acceso no retirado
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.admin_users a
                 where a.user_id = auth.uid() and a.revoked_at is null);
$$;

-- 3. Lectura pública de lo activo; escritura solo de administradores
create policy productos_lectura_publica on public.products
  for select using (active);
create policy productos_admin on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- 4. Operaciones públicas: permisos revocados y otorgados de forma explícita
revoke all on function public.place_order(jsonb, jsonb, text, text) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text)
  to anon, authenticated;`),
      h2('2.4 Separación de Funciones'),
      bullet('Nadie puede retirarse el acceso a sí mismo: dejaría la tienda sin nadie que pueda devolverlo.'),
      bullet('Nadie puede borrar su propia cuenta ni la de un moderador. Borrar exige escribir el nombre de usuario y queda registrado en audit_log.'),
      bullet('Ningún moderador puede ser restablecido, suspendido ni borrado desde el panel.'),
      bullet('El moderador cambia su propia contraseña como cualquier usuario, demostrando la actual.'),
      bullet('La intención de retirar o devolver el acceso viaja escrita (revoke / restore); cualquier otro valor se rechaza.'),
      bullet('El rol de moderador nunca se lee de datos editables por el usuario ni de un token sin validar.'),
      h2('2.5 Política de Contraseñas'),
      tabla(
        ['Regla', 'Detalle', 'Control'],
        [
          ['Longitud', 'Entre 12 y 128 caracteres.', 'Verificado en el servidor al crear, cambiar o restablecer.'],
          ['Almacenamiento', 'Hash irreversible gestionado por Supabase Auth (bcrypt). Nadie puede leerla ni recuperarla.', 'Técnico.'],
          ['Personal e intransferible', 'Una cuenta por persona; no se comparten usuarios.', 'Política.'],
          ['Única', 'No reutilizar contraseñas de otros servicios.', 'Política.'],
          ['Cambio con prueba', 'Exige la actual, la nueva y su repetición. La actual se verifica en una sesión aislada que se cierra al terminar.', 'Técnico.'],
          ['Contraseña inicial', 'La entregada por el moderador se cambia en el primer ingreso.', 'Política.'],
          ['Ante sospecha', 'Cambio inmediato (capítulo 6).', 'Política.'],
          ['En el código', 'Ninguna contraseña en el repositorio, ni en claro ni con hash.', 'Técnico: el alta inicial lee .env.local.'],
        ],
        [2100, 4600, 2926],
      ),
      espacio(),
      p('Recomendación al personal: usar una **frase de contraseña** de varias palabras y guardarla en un gestor de contraseñas; no enviarla por WhatsApp ni por correo. El sistema no envía correos de recuperación: el moderador restablece la clave de un administrador, y el responsable técnico la del moderador desde Supabase.'),
      h2('2.6 Gestión de Cuentas'),
      negrita('Alta'),
      ...pasos([
        'El moderador entra a Configuración → Crear usuario y define usuario (en minúsculas), nombre completo y contraseña inicial.',
        'El sistema impide duplicados escapando los comodines de la búsqueda; si el registro falla a mitad, elimina la identidad recién creada.',
        'Las credenciales se entregan en persona y se cambian en el primer ingreso.',
      ]),
      negrita('Baja de un empleado'),
      ...pasos([
        'El moderador pulsa Retirar acceso el mismo día de la salida.',
        'El retiro rige en la aplicación y en la base de datos: la cuenta pierde el panel y la escritura aunque tenga la sesión abierta.',
        'Retirar no borra la cuenta, y Devolver acceso revierte un error.',
        'Si la persona no va a volver, Borrar elimina la cuenta para siempre tras escribir su usuario; audit_log conserva lo que hizo.',
      ]),
      p('Revisión mensual: el moderador verifica que solo el personal actual tenga acceso activo.'),
      h2('2.7 Sesiones'),
      bullet('La sesión del panel se guarda en cookies gestionadas por Supabase y se renueva solo dentro de /admin.'),
      bullet('El token de acceso vence a los 60 minutos (configuración de Supabase) y se renueva mientras el panel está en uso; el usuario y su estado se revalidan en cada petición.'),
      bullet('Las respuestas del panel llevan Cache-Control: no-store y X-Robots-Tag: noindex.'),
      bullet('Salir cierra la sesión en Supabase. Política: cerrar sesión al terminar y siempre en equipos compartidos.'),

      // ═══════════════════════════════ 3
      h1('3. Auditoría y Trazabilidad de Transacciones (Logging)'),
      p('El registro continuo de las acciones del usuario disuade los abusos internos y permite reconstruir lo ocurrido ante una anomalía. Sky Import registra automáticamente **quién**, **cuándo** y **qué** datos se alteraron en las tablas de negocio y de cuentas.'),
      h2('3.1 Estructura de la Bitácora de Auditoría'),
      tabla(
        ['Columna', 'Tipo', 'Contenido'],
        [
          ['id', 'bigserial', 'Número correlativo del evento.'],
          ['actor_id', 'uuid', 'Usuario autenticado que hizo el cambio (auth.uid()). Vacío cuando el cambio lo origina la tienda pública al registrar un pedido.'],
          ['actor_role', 'text', 'Rol de base de datos de la conexión (anon, authenticated, service_role).'],
          ['action', 'text', 'INSERT, UPDATE o DELETE (restricción CHECK).'],
          ['table_name', 'text', 'Tabla afectada.'],
          ['row_id', 'text', 'Identificador de la fila afectada.'],
          ['old_data', 'jsonb', 'Valores anteriores (UPDATE y DELETE).'],
          ['new_data', 'jsonb', 'Valores nuevos (INSERT y UPDATE).'],
          ['created_at', 'timestamptz', 'Fecha y hora del evento.'],
        ],
        [1800, 1600, 6226],
      ),
      espacio(),
      p('Tablas auditadas: products, product_variants, categories, coupons, orders, order_items, settings, shipping_zones y admin_users.'),
      h2('3.2 Implementación con Disparadores'),
      p('Extracto de la migración 20261213000100_bitacora_auditoria.sql:'),
      codigo(`create table if not exists public.audit_log (
  id bigserial primary key,
  actor_id uuid,
  actor_role text not null default current_user,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  table_name text not null,
  row_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
create policy bitacora_lectura_admin on public.audit_log
  for select to authenticated using (public.is_admin());

create or replace function public.registrar_auditoria() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  anterior jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  nuevo    jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
begin
  -- Un UPDATE sin cambios reales no se registra
  if tg_op = 'UPDATE' and (anterior - 'updated_at') = (nuevo - 'updated_at') then
    return new;
  end if;
  insert into public.audit_log (actor_id, action, table_name, row_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name,
          coalesce(nuevo->>'id', anterior->>'id', nuevo->>'user_id', nuevo->>'key'),
          anterior, nuevo);
  return coalesce(new, old);
end; $$;

-- La bitácora no se reescribe: UPDATE y DELETE se rechazan siempre
create trigger bitacora_inalterable before update or delete on public.audit_log
  for each row execute function public.bitacora_inalterable();

-- Un disparador por tabla de negocio
create trigger auditoria after insert or update or delete on public.products
  for each row execute function public.registrar_auditoria();`),
      h2('3.3 Propiedades de la Bitácora'),
      bullet('**Inalterable**: no existe política de escritura para ningún rol de la aplicación y un disparador rechaza toda modificación o borrado, incluso del dueño de la base.'),
      bullet('**Confidencial**: solo un administrador vigente puede leerla.'),
      bullet('**Completa**: la escribe la base de datos, así que registra también los cambios hechos fuera del panel.'),
      bullet('**Sin ruido**: un guardado que no cambia ningún valor no genera evento.'),
      h2('3.4 Consulta de la Bitácora'),
      p('Desde el editor SQL de Supabase, el responsable técnico puede reconstruir, por ejemplo, el historial de precios de una pieza:'),
      codigo(`select l.created_at, u.username as quien, l.action,
       l.old_data->>'price_usd' as precio_anterior,
       l.new_data->>'price_usd' as precio_nuevo
from public.audit_log l
left join public.admin_users u on u.user_id = l.actor_id
where l.table_name = 'products'
  and l.new_data->>'slug' = 'geforce-rtx-5080-16gb'
order by l.created_at desc;`),
      h2('3.5 Verificación'),
      p('La suite de PostgreSQL efímero (tests/database/pedidos.mjs) comprueba, sobre una base real y aislada, que la bitácora registra quién cambió un precio con su valor anterior y nuevo; que un guardado sin cambios no genera evento; que los pedidos quedan registrados; que la bitácora rechaza modificaciones y borrados incluso del dueño; y que el visitante no puede leerla ni insertar registros, mientras un administrador vigente sí la lee. Resultado del 13/12/2026: 16 de 16 comprobaciones aprobadas.'),

      // ═══════════════════════════════ 4
      h1('4. Gestión de Respaldos y Recuperación ante Desastres'),
      p('La fiabilidad de los datos depende de la capacidad de recuperarlos ante fallas o corrupción lógica. Principio rector: **un respaldo no verificado mediante una restauración no constituye un respaldo válido**.'),
      h2('4.1 Estrategia de Copias de Seguridad'),
      tabla(
        ['Tipo de respaldo', 'Frecuencia', 'Herramienta', 'Retención'],
        [
          ['Copia lógica completa (tablas de negocio, cuentas, esquema e historial de migraciones)', 'Diaria', 'scripts/backup-snapshot.sql (consulta de solo lectura en una sola sentencia)', '30 días en almacenamiento privado'],
          ['Prueba de restauración', 'En cada respaldo', 'scripts/verificar-respaldo.mjs sobre PostgreSQL local aislado', 'Informe verification.json junto a cada copia'],
          ['Código y migraciones', 'En cada cambio', 'Git y GitHub', 'Historial completo'],
        ],
        [3000, 1500, 3200, 1926],
      ),
      espacio(),
      tabla(
        ['Objetivo de recuperación', 'Valor'],
        [
          ['RPO (pérdida máxima de datos aceptable)', '24 horas: lo registrado desde el último respaldo diario.'],
          ['RTO (tiempo máximo para restablecer el servicio)', '4 horas desde la detección del incidente.'],
        ],
        [4400, 5226],
      ),
      h2('4.2 Procedimiento de Respaldo y Restauración de Prueba'),
      ...pasos([
        'Ejecutar backup-snapshot.sql en el editor SQL del proyecto de Supabase y guardar el resultado como snapshot.json en una carpeta con permisos restringidos al responsable técnico, fuera del repositorio.',
        'Restaurar la copia en una base PostgreSQL local y aislada (solo 127.0.0.1) con el verificador.',
        'Comparar todos los registros restaurados, las políticas y la presencia de la última migración. Si hay diferencias, la copia no se conserva y se investiga.',
        'Comprimir la copia verificada, registrar su tamaño y huella SHA-256, y guardarla en almacenamiento privado sin sobrescribir copias anteriores.',
      ]),
      codigo(`# Verificación de un respaldo (Windows PowerShell, desde C:\\Code\\SkyImport)
node scripts/verificar-respaldo.mjs "%LOCALAPPDATA%\\SkyImport\\backups\\2026-12-13"
# Salida esperada: código 0 y verification.json con todas las tablas coincidentes`),
      h2('4.3 Restauración ante un Desastre'),
      ...pasos([
        'Detener los cambios en el panel y avisar al personal.',
        'Elegir el último respaldo con verificación correcta.',
        'Aplicar su script restore-public-and-auth-records.sql sobre el proyecto restablecido.',
        'Comprobar acceso al panel, catálogo y registro de un pedido de prueba, y cancelarlo.',
        'Registrar el incidente con la pérdida de datos efectiva.',
      ]),
      h2('4.4 Disponibilidad'),
      p('Las páginas públicas se generan por adelantado e incluyen un catálogo de respaldo: si la base no responde, la tienda sigue mostrando productos, pero no registra pedidos ni abre el panel.'),
      aviso('Plan gratuito de Supabase', 'Supabase pausa los proyectos gratuitos tras varios días sin actividad. Mientras está pausado, el panel no permite iniciar sesión y los pedidos no se registran. El responsable técnico revisa el estado del proyecto antes de cada demostración y lo reactiva con Restore project. Para operación comercial continua se recomienda un plan que no pause el proyecto.'),

      // ═══════════════════════════════ 5
      h1('5. Prevención de Vulnerabilidades y Validación de Entradas'),
      p('Conforme al lineamiento 7 de Sommerville, la causa raíz de la mayoría de las intrusiones —incluida la inyección SQL— es procesar entradas del usuario sin verificar su tipo, longitud y formato.'),
      h2('5.1 Consultas Parametrizadas'),
      p('Queda prohibido construir sentencias SQL concatenando texto. Sky Import accede a la base mediante el cliente de Supabase, que envía filtros y valores como parámetros separados de la consulta, y mediante funciones con parámetros tipados:'),
      codigo(`// PRÁCTICA INSEGURA (vulnerable a inyección SQL): no se usa en el proyecto
const sql = "select * from admin_users where username = '" + usuario + "'"

// PRÁCTICA SEGURA (usada en el panel): el valor viaja como parámetro
const { data } = await supabase
  .from('admin_users')
  .select('user_id, revoked_at')
  .eq('user_id', id)

// Pedido: función con parámetros tipados; los importes los calcula la base
await supabase.rpc('place_order', { p_items, p_customer, p_zone_slug, p_coupon_code })`),
      p('Donde se busca por patrón (nombres de usuario), los comodines se escapan antes de consultar para que un guion bajo no coincida con cualquier carácter.'),
      h2('5.2 Validación en el Servidor y en la Base'),
      bullet('Los formularios del panel se procesan en acciones del servidor que validan presencia, longitud y formato antes de escribir.'),
      bullet('place_order valida existencia y visibilidad de cada pieza, variante, stock, zona de envío y cupón, y rechaza toda la operación ante cualquier inconsistencia.'),
      bullet('La base aplica 17 restricciones CHECK (precios, costos, unidades y umbrales no negativos, entre otras), además de claves foráneas y únicas.'),
      bullet('Las funciones security definer fijan su search_path para que no puedan ser desviadas a objetos maliciosos.'),
      h2('5.3 Protección de la Aplicación Web'),
      tabla(
        ['Cabecera / medida', 'Ámbito', 'Protege contra'],
        [
          ['X-Content-Type-Options: nosniff', 'Todo el sitio', 'Interpretación de archivos con un tipo distinto al declarado.'],
          ['Referrer-Policy: strict-origin-when-cross-origin', 'Todo el sitio', 'Fuga de rutas internas a otros sitios.'],
          ['X-Frame-Options: SAMEORIGIN', 'Todo el sitio', 'Clickjacking.'],
          ['X-Robots-Tag: noindex, nofollow, noarchive', '/admin', 'Indexación del panel en buscadores.'],
          ['Cache-Control: no-store', '/admin', 'Copias en caché de datos privados.'],
          ['X-Powered-By desactivado', 'Todo el sitio', 'Revelar la tecnología del servidor.'],
          ['Solo imágenes propias', 'Todo el sitio', 'Contenido remoto no controlado.'],
        ],
        [3900, 1600, 4126],
      ),
      h2('5.4 Gestión de Secretos'),
      tabla(
        ['Variable', 'Dónde vive', 'Regla'],
        [
          ['NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY', 'Vercel y .env.local', 'Públicas por diseño: solo permiten lo que autoriza RLS.'],
          ['SUPABASE_SERVICE_ROLE_KEY', 'Vercel y .env.local, solo servidor', 'Nunca en el navegador, capturas, repositorio ni mensajes. El módulo que la usa es solo-servidor: la compilación falla si se importa en el cliente.'],
        ],
        [3600, 2600, 3426],
      ),
      espacio(),
      bullet('.env.local está excluido de Git; .env.example no contiene valores reales.'),
      bullet('Las cuentas de GitHub, Vercel y Supabase deben tener verificación en dos pasos.'),
      bullet('Si una clave se expone, se rota en Supabase, se actualiza en Vercel y se vuelve a publicar.'),
      h2('5.5 Lista de Cotejo de Verificación de Seguridad'),
      p('Lista de verificación de la cátedra para la auditoría técnica antes de la defensa final, con su estado en Sky Import:'),
      tabla(
        ['Verificación', 'Estado', 'Evidencia'],
        [
          ['¿Se revocaron los privilegios por defecto de PUBLIC?', 'Sí', 'RLS sin políticas para anon en tablas privadas; revoke all ... from public en funciones y en audit_log.'],
          ['¿Las contraseñas se protegen con hash irreversible?', 'Sí', 'Supabase Auth con bcrypt. El repositorio no contiene contraseñas.'],
          ['¿La base cuenta con bitácora automática de auditoría mediante disparadores?', 'Sí', 'audit_log con disparadores en 9 tablas (capítulo 3).'],
          ['¿Se ejecutaron simulacros reales de restauración?', 'Sí', 'verificar-respaldo.mjs restaura cada copia en PostgreSQL aislado (capítulo 4).'],
          ['¿Todas las consultas usan sentencias parametrizadas?', 'Sí', 'Cliente de Supabase y funciones con parámetros tipados; sin SQL concatenado (5.1).'],
          ['¿Hay expiración automática de sesiones?', 'Sí', 'Token de acceso de 60 minutos con revalidación del usuario en cada petición (2.7).'],
        ],
        [3900, 1000, 4726],
      ),

      // ═══════════════════════════════ 6
      h1('6. Respuesta a Incidentes'),
      tabla(
        ['Incidente', 'Respuesta inmediata', 'Seguimiento'],
        [
          ['Contraseña de un administrador expuesta', 'El moderador la restablece o retira el acceso.', 'Revisar en audit_log los cambios de esa cuenta.'],
          ['Empleado desvinculado', 'Retirar acceso el mismo día; borrar la cuenta si no va a volver.', 'Revisión mensual de cuentas.'],
          ['Contraseña del moderador expuesta', 'Cambiarla; si no es posible, restablecerla en Supabase.', 'Revisar cuentas creadas y accesos devueltos en audit_log.'],
          ['Clave de servicio expuesta', 'Rotarla en Supabase, actualizar Vercel y publicar.', 'Revisar admin_users y registros de autenticación.'],
          ['Pedidos falsos que reservan stock', 'Cancelarlos desde el panel.', 'Evaluar un límite por origen (capítulo 7).'],
          ['Cambio indebido de precios o tasa', 'Corregir desde el panel.', 'Identificar la cuenta en audit_log.'],
          ['Base pausada o caída', 'Reactivar el proyecto en Supabase.', 'Probar acceso y un pedido de prueba; cancelarlo.'],
          ['Pérdida o corrupción de datos', 'Detener cambios.', 'Restaurar el último respaldo verificado (4.3).'],
        ],
        [2800, 3400, 3426],
      ),
      espacio(),
      p('Todo incidente se registra con fecha, descripción, cuentas involucradas, acciones tomadas y datos afectados.'),

      // ═══════════════════════════════ 7
      h1('7. Limitaciones Conocidas y Riesgos Aceptados'),
      tabla(
        ['Limitación', 'Motivo y mitigación'],
        [
          ['Sin segundo factor en el panel', 'Pocas cuentas. Se mitiga con contraseñas largas, cuentas personales, retiro inmediato y bitácora.'],
          ['Sin bloqueo propio por intentos fallidos', 'Se delega en los límites de frecuencia de Supabase Auth. Evaluar un bloqueo propio si crece el personal.'],
          ['place_order y validate_coupon son públicas', 'Necesario para comprar sin cuenta. Un tercero podría registrar pedidos falsos o probar códigos de cupón. Se mitiga cancelando pedidos falsos y usando códigos difíciles de adivinar con límite de usos.'],
          ['Pausa del plan gratuito', 'Ver 4.4.'],
        ],
        [3000, 6626],
      ),

      // ═══════════════════════════════ 8
      h1('8. Verificación Periódica'),
      tabla(
        ['Frecuencia', 'Verificación', 'Responsable'],
        [
          ['Antes de cada demostración', 'El proyecto de Supabase está activo y el panel permite iniciar sesión.', 'Responsable técnico'],
          ['Diaria', 'Respaldo generado y verificado por restauración.', 'Responsable técnico'],
          ['Semanal', 'Pedidos no concretados cancelados.', 'Administradores'],
          ['Mensual', 'Solo el personal actual tiene acceso; revisión de eventos de admin_users y settings en audit_log.', 'Moderador'],
          ['Ante cada cambio de código', 'Lint, tipos, pruebas automáticas, pruebas de PostgreSQL y compilación.', 'Desarrollador'],
          ['Semestral', 'Rotación de la clave de servicio y revisión de las cuentas de GitHub, Vercel y Supabase.', 'Responsable técnico'],
        ],
        [2400, 5000, 2226],
      ),
    ],
  })
}


// ─────────────────────────────────────────────────────────────── salida

const salidas = [
  ['Manual-de-Usuario-Administrador-Sky-Import.docx', manualUsuario()],
  ['Manual-de-Seguridad-Sky-Import.docx', manualSeguridad()],
]
for (const [nombre, doc] of salidas) {
  const ruta = join(SALIDA, nombre)
  writeFileSync(ruta, await Packer.toBuffer(doc))
  console.log('escrito', ruta)
}
