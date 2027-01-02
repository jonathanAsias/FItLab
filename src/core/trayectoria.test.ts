import { describe, expect, it } from 'vitest'
import { tramosTrayectoria, type MuestraTrayectoria } from './trayectoria'

function p(tiempoS: number, xPx: number, yPx: number): MuestraTrayectoria {
  return { tiempoS, xPx, yPx }
}

function hueco(tiempoS: number): MuestraTrayectoria {
  return { tiempoS, xPx: null, yPx: null }
}

describe('tramosTrayectoria', () => {
  it('une un recorrido continuo en un solo tramo', () => {
    const muestras = [p(0, 10, 20), p(0.1, 12, 22), p(0.2, 14, 24)]
    expect(tramosTrayectoria(muestras)).toEqual([
      [
        { xPx: 10, yPx: 20 },
        { xPx: 12, yPx: 22 },
        { xPx: 14, yPx: 24 },
      ],
    ])
  })

  it('abre un hueco en cada pérdida y no une los tramos', () => {
    const muestras = [
      p(0, 10, 20),
      p(0.1, 11, 21),
      hueco(0.2),
      p(0.3, 30, 40),
      p(0.4, 31, 41),
    ]
    expect(tramosTrayectoria(muestras)).toEqual([
      [
        { xPx: 10, yPx: 20 },
        { xPx: 11, yPx: 21 },
      ],
      [
        { xPx: 30, yPx: 40 },
        { xPx: 31, yPx: 41 },
      ],
    ])
  })

  it('deja un punto aislado como tramo de un solo punto', () => {
    const muestras = [p(0, 5, 6), hueco(0.1), p(0.2, 7, 8), hueco(0.3)]
    expect(tramosTrayectoria(muestras)).toEqual([
      [{ xPx: 5, yPx: 6 }],
      [{ xPx: 7, yPx: 8 }],
    ])
  })

  it('recorta hasta el cuadro actual, inclusive', () => {
    const muestras = [p(0, 1, 1), p(0.1, 2, 2), p(0.2, 3, 3), p(0.3, 4, 4)]
    expect(tramosTrayectoria(muestras, 1)).toEqual([
      [
        { xPx: 1, yPx: 1 },
        { xPx: 2, yPx: 2 },
      ],
    ])
  })

  it('omite cuadros antes del inicio del recorte', () => {
    const muestras = [hueco(0), p(0.1, 2, 2), p(0.2, 3, 3)]
    expect(tramosTrayectoria(muestras, 2, 1)).toEqual([
      [
        { xPx: 2, yPx: 2 },
        { xPx: 3, yPx: 3 },
      ],
    ])
  })

  it('devuelve lista vacía si no hay muestras o el recorte es inválido', () => {
    expect(tramosTrayectoria([])).toEqual([])
    expect(tramosTrayectoria([p(0, 1, 1)], -1)).toEqual([])
    expect(tramosTrayectoria([p(0, 1, 1)], 0, 1)).toEqual([])
  })
})
