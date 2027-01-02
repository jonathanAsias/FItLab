import { anguloInteriorGrados } from './angulos.ts'
import type { PuntoVideo } from './coordenadasVideo.ts'

/** Umbral provisional de visibility. Pendiente de definir con datos reales. */
export const VISIBILITY_MINIMA_PROVISIONAL = 0.5

export type LadoCuerpo = 'izquierdo' | 'derecho'

export type PuntoPoseCrudo = {
  xPx: number
  yPx: number
  visibility: number | undefined
}

export type LadoPoseCrudo = {
  hombro: PuntoPoseCrudo
  cadera: PuntoPoseCrudo
  rodilla: PuntoPoseCrudo
  tobillo: PuntoPoseCrudo
}

export type CuadroPoseCrudo =
  | { tiempoS: number; hayPose: false }
  | {
      tiempoS: number
      hayPose: true
      izquierdo: LadoPoseCrudo
      derecho: LadoPoseCrudo
    }

export type PuntoPoseMedido = {
  xPx: number | null
  yPx: number | null
  visibility: number | null
}

export type MedicionCuadroPose = {
  tiempoS: number
  hayPose: boolean
  lado: LadoCuerpo | null
  hombro: PuntoPoseMedido
  cadera: PuntoPoseMedido
  rodilla: PuntoPoseMedido
  tobillo: PuntoPoseMedido
  anguloRodillaGrados: number | null
  anguloCaderaGrados: number | null
}

export type ResumenMedicionPose = {
  cuadros: number
  noMedidos: number
  sinAnguloRodilla: number
  sinAnguloCadera: number
  sinPose: number
}

export type ResultadoMedicionPose = {
  lado: LadoCuerpo | null
  mediciones: MedicionCuadroPose[]
  resumen: ResumenMedicionPose
}

const PUNTO_VACIO: PuntoPoseMedido = { xPx: null, yPx: null, visibility: null }

const NOMBRES_PUNTO = ['hombro', 'cadera', 'rodilla', 'tobillo'] as const

function visibilityUsable(valor: number | undefined): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

function visibilityParaMedia(punto: PuntoPoseCrudo): number {
  return visibilityUsable(punto.visibility) ?? 0
}

function mediaVisibility(lado: LadoPoseCrudo): number {
  let suma = 0
  for (const nombre of NOMBRES_PUNTO) {
    suma += visibilityParaMedia(lado[nombre])
  }
  return suma / NOMBRES_PUNTO.length
}

function medirPunto(punto: PuntoPoseCrudo): PuntoPoseMedido {
  const visibility = visibilityUsable(punto.visibility)
  if (
    visibility === null ||
    visibility < VISIBILITY_MINIMA_PROVISIONAL ||
    !Number.isFinite(punto.xPx) ||
    !Number.isFinite(punto.yPx)
  ) {
    return { xPx: null, yPx: null, visibility }
  }
  return { xPx: punto.xPx, yPx: punto.yPx, visibility }
}

function comoPuntoVideo(punto: PuntoPoseMedido): PuntoVideo | null {
  if (punto.xPx === null || punto.yPx === null) {
    return null
  }
  return { xPx: punto.xPx, yPx: punto.yPx }
}

function anguloDeTres(
  a: PuntoPoseMedido,
  vertice: PuntoPoseMedido,
  c: PuntoPoseMedido,
): number | null {
  const pa = comoPuntoVideo(a)
  const pv = comoPuntoVideo(vertice)
  const pc = comoPuntoVideo(c)
  if (!pa || !pv || !pc) {
    return null
  }
  return anguloInteriorGrados(pa, pv, pc)
}

function medicionVacia(
  tiempoS: number,
  hayPose: boolean,
  lado: LadoCuerpo | null,
): MedicionCuadroPose {
  return {
    tiempoS,
    hayPose,
    lado,
    hombro: PUNTO_VACIO,
    cadera: PUNTO_VACIO,
    rodilla: PUNTO_VACIO,
    tobillo: PUNTO_VACIO,
    anguloRodillaGrados: null,
    anguloCaderaGrados: null,
  }
}

/** Pasa coordenadas normalizadas 0–1 a píxeles del video. */
export function puntoNormalizadoAPixeles(
  xNorm: number,
  yNorm: number,
  anchoPx: number,
  altoPx: number,
): PuntoVideo | null {
  if (
    !Number.isFinite(xNorm) ||
    !Number.isFinite(yNorm) ||
    !Number.isFinite(anchoPx) ||
    !Number.isFinite(altoPx) ||
    anchoPx <= 0 ||
    altoPx <= 0
  ) {
    return null
  }
  return { xPx: xNorm * anchoPx, yPx: yNorm * altoPx }
}

/**
 * Elige un solo lado para todo el video: el de mayor visibility media
 * de hombro, cadera, rodilla y tobillo, solo en cuadros con pose.
 */
export function elegirLadoVisible(cuadros: readonly CuadroPoseCrudo[]): LadoCuerpo | null {
  let sumaIzquierdo = 0
  let sumaDerecho = 0
  let conPose = 0

  for (const cuadro of cuadros) {
    if (!cuadro.hayPose) continue
    sumaIzquierdo += mediaVisibility(cuadro.izquierdo)
    sumaDerecho += mediaVisibility(cuadro.derecho)
    conPose += 1
  }

  if (conPose === 0 || sumaIzquierdo === sumaDerecho) {
    return null
  }
  return sumaIzquierdo > sumaDerecho ? 'izquierdo' : 'derecho'
}

export function resumirMedicionPose(
  mediciones: readonly MedicionCuadroPose[],
): ResumenMedicionPose {
  let noMedidos = 0
  let sinAnguloRodilla = 0
  let sinAnguloCadera = 0
  let sinPose = 0

  for (const medicion of mediciones) {
    if (!medicion.hayPose) sinPose += 1
    if (medicion.anguloRodillaGrados === null) sinAnguloRodilla += 1
    if (medicion.anguloCaderaGrados === null) sinAnguloCadera += 1
    if (medicion.anguloRodillaGrados === null || medicion.anguloCaderaGrados === null) {
      noMedidos += 1
    }
  }

  return {
    cuadros: mediciones.length,
    noMedidos,
    sinAnguloRodilla,
    sinAnguloCadera,
    sinPose,
  }
}

function medirCuadro(
  cuadro: CuadroPoseCrudo,
  lado: LadoCuerpo | null,
): MedicionCuadroPose {
  if (!cuadro.hayPose) {
    return medicionVacia(cuadro.tiempoS, false, lado)
  }
  if (lado === null) {
    return medicionVacia(cuadro.tiempoS, true, null)
  }

  const crudo = lado === 'izquierdo' ? cuadro.izquierdo : cuadro.derecho
  const hombro = medirPunto(crudo.hombro)
  const cadera = medirPunto(crudo.cadera)
  const rodilla = medirPunto(crudo.rodilla)
  const tobillo = medirPunto(crudo.tobillo)

  return {
    tiempoS: cuadro.tiempoS,
    hayPose: true,
    lado,
    hombro,
    cadera,
    rodilla,
    tobillo,
    anguloRodillaGrados: anguloDeTres(cadera, rodilla, tobillo),
    anguloCaderaGrados: anguloDeTres(hombro, cadera, rodilla),
  }
}

/** Mide pose por cuadro. No suaviza ni rellena huecos. */
export function medirPose(cuadros: readonly CuadroPoseCrudo[]): ResultadoMedicionPose {
  const lado = elegirLadoVisible(cuadros)
  const mediciones = cuadros.map((cuadro) => medirCuadro(cuadro, lado))
  return {
    lado,
    mediciones,
    resumen: resumirMedicionPose(mediciones),
  }
}
