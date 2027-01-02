import type { PuntoVideo } from './coordenadasVideo.ts'

function esPuntoFinito(punto: PuntoVideo): boolean {
  return Number.isFinite(punto.xPx) && Number.isFinite(punto.yPx)
}

/**
 * Ángulo interior en el vértice, en grados, entre 0 y 180.
 * Usa píxeles del video. Devuelve null si falta un dato o un brazo mide 0.
 */
export function anguloInteriorGrados(
  a: PuntoVideo,
  vertice: PuntoVideo,
  c: PuntoVideo,
): number | null {
  if (!esPuntoFinito(a) || !esPuntoFinito(vertice) || !esPuntoFinito(c)) {
    return null
  }

  const ax = a.xPx - vertice.xPx
  const ay = a.yPx - vertice.yPx
  const cx = c.xPx - vertice.xPx
  const cy = c.yPx - vertice.yPx
  const largoA = Math.hypot(ax, ay)
  const largoC = Math.hypot(cx, cy)
  if (largoA === 0 || largoC === 0) {
    return null
  }

  const cruz = ax * cy - ay * cx
  const punto = ax * cx + ay * cy
  return (Math.atan2(Math.abs(cruz), punto) * 180) / Math.PI
}
