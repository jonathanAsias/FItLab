import type { PuntoVideo } from '../core/coordenadasVideo.ts'

export type ImagenGris = {
  anchoPx: number
  altoPx: number
  datos: Uint8Array
}

/** Posición en píxeles del video original. x e y son null cuando la barra se perdió. */
export type MuestraBarra =
  | { tiempoS: number; xPx: number; yPx: number; confianza: number }
  | { tiempoS: number; xPx: null; yPx: null; confianza: number }

/** Las fracciones se miden sobre el lado corto de la imagen. */
export type ConfigRastreo = {
  ladoPlantillaFraccion: number
  /** Radio mínimo de búsqueda alrededor de la última posición medida. */
  radioBusquedaFraccion: number
  /** Cuánto crece el radio por cada segundo desde la última posición medida. */
  velocidadBusquedaFraccionS: number
  radioMaximoFraccion: number
  /** Similitud mínima (0 a 1) para aceptar una posición. */
  confianzaMinima: number
  /** Desviación mínima de gris para que la plantilla tenga detalle. */
  contrasteMinimo: number
  /** Giro máximo de la plantilla original que se prueba, a cada lado. */
  giroMaximoGrados: number
  pasoGiroGrados: number
  /** Preferencia por candidatos cercanos al elegir entre parecidos. No altera la confianza. */
  penalizacionDistancia: number
}

/** Valores provisionales de rastreo; la confianza mínima sigue pendiente en la spec 001. */
export const CONFIG_RASTREO: ConfigRastreo = {
  ladoPlantillaFraccion: 0.12,
  radioBusquedaFraccion: 0.06,
  velocidadBusquedaFraccionS: 1,
  radioMaximoFraccion: 0.15,
  confianzaMinima: 0.6,
  contrasteMinimo: 6,
  giroMaximoGrados: 90,
  pasoGiroGrados: 10,
  penalizacionDistancia: 0.1,
}

const PENALIZACION_GIRO = 0.02
const RANGO_GIRO_MAXIMO = 3
const FRACCION_VISIBLE_MINIMA = 0.5

export type Rastreador = {
  muestraInicial: MuestraBarra
  rastrear: (imagen: ImagenGris, tiempoS: number) => MuestraBarra
}

export function rgbaAGris(
  rgba: Uint8ClampedArray | Uint8Array,
  anchoPx: number,
  altoPx: number,
): ImagenGris {
  const datos = new Uint8Array(anchoPx * altoPx)
  for (let i = 0, j = 0; i < datos.length; i += 1, j += 4) {
    datos[i] = (rgba[j]! * 77 + rgba[j + 1]! * 150 + rgba[j + 2]! * 29 + 128) >> 8
  }
  return { anchoPx, altoPx, datos }
}

type Plantilla = {
  dx: Int16Array
  dy: Int16Array
  indices: Int32Array
  /** Valores con la media restada. */
  valores: Float32Array
  norma: number
  desviacion: number
}

function acotar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), maximo)
}

function muestraBilineal(imagen: ImagenGris, x: number, y: number): number {
  const { anchoPx, altoPx, datos } = imagen
  const xc = acotar(x, 0, anchoPx - 1)
  const yc = acotar(y, 0, altoPx - 1)
  const x0 = Math.min(Math.floor(xc), anchoPx - 2)
  const y0 = Math.min(Math.floor(yc), altoPx - 2)
  const fx = xc - x0
  const fy = yc - y0
  const i = y0 * anchoPx + x0
  const arriba = datos[i]! * (1 - fx) + datos[i + 1]! * fx
  const abajo = datos[i + anchoPx]! * (1 - fx) + datos[i + anchoPx + 1]! * fx
  return arriba * (1 - fy) + abajo * fy
}

/** Recorte circular del primer cuadro, girado alrededor del punto marcado. */
function crearPlantilla(
  imagen: ImagenGris,
  cx: number,
  cy: number,
  radio: number,
  giroRad: number,
  paso: number,
): Plantilla {
  const cos = Math.cos(giroRad)
  const sen = Math.sin(giroRad)
  const dxs: number[] = []
  const dys: number[] = []
  const crudos: number[] = []
  for (let dy = -radio; dy <= radio; dy += paso) {
    for (let dx = -radio; dx <= radio; dx += paso) {
      if (dx * dx + dy * dy > radio * radio) continue
      const sx = cx + cos * dx + sen * dy
      const sy = cy - sen * dx + cos * dy
      if (sx < 0 || sy < 0 || sx > imagen.anchoPx - 1 || sy > imagen.altoPx - 1) continue
      dxs.push(dx)
      dys.push(dy)
      crudos.push(muestraBilineal(imagen, sx, sy))
    }
  }
  const n = crudos.length
  const media = n > 0 ? crudos.reduce((a, b) => a + b, 0) / n : 0
  const valores = Float32Array.from(crudos, (v) => v - media)
  let sumaCuadrados = 0
  for (const v of valores) sumaCuadrados += v * v
  return {
    dx: Int16Array.from(dxs),
    dy: Int16Array.from(dys),
    indices: Int32Array.from(dxs, (dx, i) => dys[i]! * imagen.anchoPx + dx),
    valores,
    norma: Math.sqrt(sumaCuadrados),
    desviacion: n > 0 ? Math.sqrt(sumaCuadrados / n) : 0,
  }
}

/** Correlación cruzada normalizada: 1 es idéntico, 0 o menos no se parece. */
function similitudInterior(p: Plantilla, datos: Uint8Array, base: number): number {
  const { indices, valores, norma } = p
  const n = indices.length
  let suma = 0
  let sumaCuadrados = 0
  let producto = 0
  for (let i = 0; i < n; i += 1) {
    const v = datos[base + indices[i]!]!
    suma += v
    sumaCuadrados += v * v
    producto += v * valores[i]!
  }
  const varianza = sumaCuadrados - (suma * suma) / n
  if (varianza <= 1e-6 || norma <= 1e-6) return 0
  return producto / (norma * Math.sqrt(varianza))
}

/** Igual que `similitudInterior`, usando solo la parte que cae dentro de la imagen. */
function similitudBorde(p: Plantilla, imagen: ImagenGris, cx: number, cy: number): number {
  const { anchoPx, altoPx, datos } = imagen
  let n = 0
  let sv = 0
  let svv = 0
  let st = 0
  let stt = 0
  let svt = 0
  for (let i = 0; i < p.valores.length; i += 1) {
    const x = cx + p.dx[i]!
    const y = cy + p.dy[i]!
    if (x < 0 || y < 0 || x >= anchoPx || y >= altoPx) continue
    const v = datos[y * anchoPx + x]!
    const t = p.valores[i]!
    n += 1
    sv += v
    svv += v * v
    st += t
    stt += t * t
    svt += v * t
  }
  if (n === 0 || n < p.valores.length * FRACCION_VISIBLE_MINIMA) return 0
  const varV = svv - (sv * sv) / n
  const varT = stt - (st * st) / n
  if (varV <= 1e-6 || varT <= 1e-6) return 0
  return (svt - (sv * st) / n) / Math.sqrt(varV * varT)
}

/** Ajuste subpíxel con una parábola sobre tres similitudes vecinas. */
function ajusteSubpixel(a: number, b: number, c: number): number {
  const curvatura = a - 2 * b + c
  if (curvatura >= 0) return 0
  return acotar((0.5 * (a - c)) / curvatura, -0.5, 0.5)
}

type Candidato = { x: number; y: number; giro: number; similitud: number; puntaje: number }

/**
 * Crea un rastreador con la plantilla del primer cuadro. La plantilla nunca se
 * actualiza con cuadros posteriores; solo se prueban copias giradas de ella.
 * `escalaX` y `escalaY` pasan de píxeles de trabajo a píxeles del video.
 */
export function crearRastreador(
  imagen: ImagenGris,
  punto: PuntoVideo,
  tiempoInicialS: number,
  opciones: { config?: ConfigRastreo; escalaX?: number; escalaY?: number } = {},
): Rastreador | null {
  const config = opciones.config ?? CONFIG_RASTREO
  const escalaX = opciones.escalaX ?? 1
  const escalaY = opciones.escalaY ?? 1
  const { anchoPx, altoPx } = imagen
  const ladoCorto = Math.min(anchoPx, altoPx)
  if (ladoCorto < 16) return null
  const radioPlantilla = Math.max(6, Math.round((ladoCorto * config.ladoPlantillaFraccion) / 2))

  const xExacto = punto.xPx / escalaX
  const yExacto = punto.yPx / escalaY
  const xInicial = acotar(Math.round(xExacto), 0, anchoPx - 1)
  const yInicial = acotar(Math.round(yExacto), 0, altoPx - 1)
  const desfaseX = xExacto - xInicial
  const desfaseY = yExacto - yInicial

  const pasosGiro = Math.floor(config.giroMaximoGrados / config.pasoGiroGrados)
  const giroRad = (g: number): number => ((g - pasosGiro) * config.pasoGiroGrados * Math.PI) / 180
  const salto = radioPlantilla >= 12 ? 2 : 1

  const original: ImagenGris = { anchoPx, altoPx, datos: imagen.datos.slice() }
  const cacheFina = new Map<number, Plantilla>()
  const cacheGruesa = new Map<number, Plantilla>()
  const obtener = (cache: Map<number, Plantilla>, g: number, paso: number): Plantilla => {
    let p = cache.get(g)
    if (!p) {
      p = crearPlantilla(original, xInicial, yInicial, radioPlantilla, giroRad(g), paso)
      cache.set(g, p)
    }
    return p
  }
  const fina = (g: number): Plantilla => obtener(cacheFina, g, 1)
  const gruesa = (g: number): Plantilla => (salto > 1 ? obtener(cacheGruesa, g, salto) : fina(g))

  if (fina(pasosGiro).desviacion < config.contrasteMinimo) return null

  let ultimoX = xInicial
  let ultimoY = yInicial
  let ultimoGiro = pasosGiro
  let ultimoTiempoS = tiempoInicialS
  let perdidosSeguidos = 0

  function similitud(p: Plantilla, actual: ImagenGris, x: number, y: number): number {
    const r = radioPlantilla
    if (x >= r && y >= r && x < anchoPx - r && y < altoPx - r) {
      return similitudInterior(p, actual.datos, y * anchoPx + x)
    }
    return similitudBorde(p, actual, x, y)
  }

  function rastrear(actual: ImagenGris, tiempoS: number): MuestraBarra {
    const transcurridoS = Math.max(0, tiempoS - ultimoTiempoS)
    const fraccion = Math.min(
      config.radioMaximoFraccion,
      Math.max(config.radioBusquedaFraccion, config.velocidadBusquedaFraccionS * transcurridoS),
    )
    const radio = Math.max(2, Math.round(ladoCorto * fraccion))
    const rangoGiro = Math.min(RANGO_GIRO_MAXIMO, 1 + perdidosSeguidos)

    const buscar = (
      plantilla: (g: number) => Plantilla,
      cx: number,
      cy: number,
      r: number,
      paso: number,
      giroCentro: number,
      rango: number,
    ): Candidato => {
      const mejor: Candidato = { x: cx, y: cy, giro: giroCentro, similitud: 0, puntaje: -Infinity }
      const xMin = Math.max(0, cx - r)
      const xMax = Math.min(anchoPx - 1, cx + r)
      const yMin = Math.max(0, cy - r)
      const yMax = Math.min(altoPx - 1, cy + r)
      const gMin = Math.max(0, giroCentro - rango)
      const gMax = Math.min(pasosGiro * 2, giroCentro + rango)
      for (let g = gMin; g <= gMax; g += 1) {
        const p = plantilla(g)
        const castigoGiro = PENALIZACION_GIRO * Math.abs(g - ultimoGiro)
        for (let y = yMin; y <= yMax; y += paso) {
          for (let x = xMin; x <= xMax; x += paso) {
            const s = similitud(p, actual, x, y)
            const distancia = Math.hypot(x - ultimoX, y - ultimoY) / radio
            const puntaje = s - castigoGiro - config.penalizacionDistancia * distancia
            if (puntaje > mejor.puntaje) {
              mejor.x = x
              mejor.y = y
              mejor.giro = g
              mejor.similitud = s
              mejor.puntaje = puntaje
            }
          }
        }
      }
      return mejor
    }

    // Con ventanas grandes se busca más espaciado para acotar el costo.
    const pasoGrueso = radio > ladoCorto * 0.1 ? salto + 1 : salto
    const grueso = buscar(gruesa, ultimoX, ultimoY, radio, pasoGrueso, ultimoGiro, rangoGiro)
    const mejor = buscar(fina, grueso.x, grueso.y, pasoGrueso + 1, 1, grueso.giro, 1)
    const confianza = acotar(mejor.similitud, 0, 1)

    if (confianza < config.confianzaMinima) {
      perdidosSeguidos += 1
      return { tiempoS, xPx: null, yPx: null, confianza }
    }

    ultimoX = mejor.x
    ultimoY = mejor.y
    ultimoGiro = mejor.giro
    ultimoTiempoS = tiempoS
    perdidosSeguidos = 0

    const p = fina(mejor.giro)
    const { x, y, similitud: s } = mejor
    const dx =
      x > 0 && x < anchoPx - 1
        ? ajusteSubpixel(similitud(p, actual, x - 1, y), s, similitud(p, actual, x + 1, y))
        : 0
    const dy =
      y > 0 && y < altoPx - 1
        ? ajusteSubpixel(similitud(p, actual, x, y - 1), s, similitud(p, actual, x, y + 1))
        : 0

    return {
      tiempoS,
      xPx: (x + dx + desfaseX) * escalaX,
      yPx: (y + dy + desfaseY) * escalaY,
      confianza,
    }
  }

  return {
    muestraInicial: { tiempoS: tiempoInicialS, xPx: punto.xPx, yPx: punto.yPx, confianza: 1 },
    rastrear,
  }
}

/** Tamaño reducido para rastrear, conservando la proporción. */
export function tamanoDeTrabajo(
  anchoPx: number,
  altoPx: number,
  ladoCortoMaximoPx = 288,
): { anchoPx: number; altoPx: number } {
  const escala = Math.min(1, ladoCortoMaximoPx / Math.min(anchoPx, altoPx))
  return {
    anchoPx: Math.round(anchoPx * escala),
    altoPx: Math.round(altoPx * escala),
  }
}

/** Recorre en orden los cuadros desde el índice 1. Entrega null si no pudo leer uno. */
export type RecorrerCuadros = (
  entregar: (indice: number, imagen: ImagenGris | null) => void,
) => Promise<void>

/** Rastrea toda la secuencia y devuelve una muestra por cada tiempo, o null si se cancela. */
export async function rastrearSecuencia(
  rastreador: Rastreador,
  tiemposS: readonly number[],
  recorrer: RecorrerCuadros,
  opciones: {
    estaCancelado?: () => boolean
    alAvanzar?: (hechos: number, total: number) => void
  } = {},
): Promise<MuestraBarra[] | null> {
  const muestras: MuestraBarra[] = [rastreador.muestraInicial]
  const sinImagen = (tiempoS: number): MuestraBarra => ({
    tiempoS,
    xPx: null,
    yPx: null,
    confianza: 0,
  })

  await recorrer((indice, imagen) => {
    const tiempoS = tiemposS[indice]
    if (opciones.estaCancelado?.() || tiempoS === undefined || indice < muestras.length) return
    while (muestras.length < indice) muestras.push(sinImagen(tiemposS[muestras.length]!))
    muestras.push(imagen ? rastreador.rastrear(imagen, tiempoS) : sinImagen(tiempoS))
    opciones.alAvanzar?.(muestras.length, tiemposS.length)
  })

  if (opciones.estaCancelado?.()) return null
  while (muestras.length < tiemposS.length) muestras.push(sinImagen(tiemposS[muestras.length]!))
  return muestras
}

export function resumirRastreo(muestras: readonly MuestraBarra[]): {
  rastreados: number
  perdidos: number
} {
  let rastreados = 0
  for (const m of muestras) {
    if (m.xPx !== null) rastreados += 1
  }
  return { rastreados, perdidos: muestras.length - rastreados }
}
