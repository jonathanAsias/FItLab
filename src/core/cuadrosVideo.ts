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
