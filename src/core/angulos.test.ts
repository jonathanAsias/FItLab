import { describe, expect, it } from 'vitest'
import { anguloInteriorGrados } from './angulos'

const origen = { xPx: 0, yPx: 0 }

describe('anguloInteriorGrados', () => {
  it('mide 90 grados en un vértice en L', () => {
    expect(anguloInteriorGrados({ xPx: 0, yPx: 10 }, origen, { xPx: 10, yPx: 0 })).toBeCloseTo(
      90,
      10,
    )
  })

  it('mide 180 grados cuando los tres puntos están alineados', () => {
    expect(
      anguloInteriorGrados({ xPx: -10, yPx: 0 }, origen, { xPx: 10, yPx: 0 }),
    ).toBeCloseTo(180, 10)
  })

  it('mide 0 grados cuando los dos brazos apuntan al mismo lado', () => {
    expect(anguloInteriorGrados({ xPx: 10, yPx: 0 }, origen, { xPx: 20, yPx: 0 })).toBeCloseTo(
      0,
      10,
    )
  })

  it('mide 45 grados en un triángulo conocido', () => {
    expect(anguloInteriorGrados({ xPx: 10, yPx: 0 }, origen, { xPx: 10, yPx: 10 })).toBeCloseTo(
      45,
      10,
    )
  })

  it('no cambia el ángulo si el video no es cuadrado y se usan píxeles', () => {
    const a = { xPx: 0, yPx: 100 }
    const vertice = { xPx: 0, yPx: 0 }
    const c = { xPx: 100, yPx: 0 }
    expect(anguloInteriorGrados(a, vertice, c)).toBeCloseTo(90, 10)
  })

  it('devuelve null si un brazo tiene longitud cero', () => {
    expect(anguloInteriorGrados(origen, origen, { xPx: 10, yPx: 0 })).toBeNull()
    expect(anguloInteriorGrados({ xPx: 10, yPx: 0 }, origen, origen)).toBeNull()
  })

  it('devuelve null si alguna coordenada no es finita', () => {
    expect(
      anguloInteriorGrados({ xPx: Number.NaN, yPx: 1 }, origen, { xPx: 1, yPx: 0 }),
    ).toBeNull()
    expect(
      anguloInteriorGrados({ xPx: 1, yPx: 1 }, { xPx: 0, yPx: Number.POSITIVE_INFINITY }, {
        xPx: 1,
        yPx: 0,
      }),
    ).toBeNull()
  })

  it('se mantiene cerca del valor conocido con un poco de ruido', () => {
    const angulo = anguloInteriorGrados(
      { xPx: 0.2, yPx: 10.1 },
      { xPx: -0.1, yPx: 0.15 },
      { xPx: 10.05, yPx: -0.2 },
    )
    expect(angulo).not.toBeNull()
    expect(angulo!).toBeGreaterThan(85)
    expect(angulo!).toBeLessThan(95)
  })
})
