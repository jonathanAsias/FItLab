import type { PuntoVideo } from './coordenadasVideo.ts'

export type CuadroLeido = {
  numeroCuadro: number
  tiempoS: number
}

/** Centro del disco marcado sobre el primer cuadro leído. */
export type MarcaInicial = PuntoVideo & CuadroLeido

export function crearMarcaInicial(
  cuadros: readonly CuadroLeido[],
  punto: PuntoVideo,
): MarcaInicial | null {
  const primero = cuadros[0]
  if (!primero) {
    return null
  }
  return {
    xPx: punto.xPx,
    yPx: punto.yPx,
    numeroCuadro: primero.numeroCuadro,
    tiempoS: primero.tiempoS,
  }
}

export function tiemposDeCuadrosS(tiemposS: readonly number[]): number[] {
  return [...tiemposS]
}

export function agregarCuadroSiEsNuevo(
  cuadros: readonly CuadroLeido[],
  tiempoS: number,
): CuadroLeido[] {
  const ultimo = cuadros[cuadros.length - 1]
  if (ultimo && tiempoS <= ultimo.tiempoS) {
    return [...cuadros]
  }

  return [...cuadros, { numeroCuadro: cuadros.length + 1, tiempoS }]
}

const TOLERANCIA_TIEMPO_S = 0.0005

/** Índice del último cuadro con tiempo menor o igual al dado, o -1 si no hay. */
export function indiceEnTiempo(tiemposS: readonly number[], tiempoS: number): number {
  let bajo = 0
  let alto = tiemposS.length - 1
  let encontrado = -1
  while (bajo <= alto) {
    const medio = (bajo + alto) >> 1
    if (tiemposS[medio]! <= tiempoS + TOLERANCIA_TIEMPO_S) {
      encontrado = medio
      bajo = medio + 1
    } else {
      alto = medio - 1
    }
  }
  return encontrado
}

export function contarCuadrosPerdidos(presentados: readonly number[]): number {
  let perdidos = 0

  for (let i = 1; i < presentados.length; i += 1) {
    const anterior = presentados[i - 1]
    const actual = presentados[i]
    if (anterior === undefined || actual === undefined) {
      continue
    }

    const salto = actual - anterior
    if (salto > 1) {
      perdidos += salto - 1
    }
  }

  return perdidos
}
