import type { PuntoVideo } from './coordenadasVideo.ts'

/** Posición de la barra. x e y son null cuando no se midió. */
export type MuestraTrayectoria = {
  tiempoS: number
  xPx: number | null
  yPx: number | null
}

function puntoMedido(muestra: MuestraTrayectoria): PuntoVideo | null {
  if (muestra.xPx === null || muestra.yPx === null) {
    return null
  }
  return { xPx: muestra.xPx, yPx: muestra.yPx }
}

/**
 * Parte el recorrido en tramos continuos. Cada pérdida abre un hueco;
 * no se une un punto medido con el siguiente si hay un cuadro sin dato.
 * `hastaIndice` y `desdeIndice` son inclusivos.
 */
export function tramosTrayectoria(
  muestras: readonly MuestraTrayectoria[],
  hastaIndice = muestras.length - 1,
  desdeIndice = 0,
): PuntoVideo[][] {
  if (
    muestras.length === 0 ||
    !Number.isInteger(desdeIndice) ||
    !Number.isInteger(hastaIndice) ||
    desdeIndice < 0 ||
    hastaIndice < desdeIndice
  ) {
    return []
  }

  const fin = Math.min(hastaIndice, muestras.length - 1)
  const tramos: PuntoVideo[][] = []
  let actual: PuntoVideo[] = []

  for (let i = desdeIndice; i <= fin; i += 1) {
    const muestra = muestras[i]
    const punto = muestra ? puntoMedido(muestra) : null
    if (!punto) {
      if (actual.length > 0) {
        tramos.push(actual)
        actual = []
      }
      continue
    }
    actual.push(punto)
  }

  if (actual.length > 0) {
    tramos.push(actual)
  }
  return tramos
}
