import { describe, expect, it } from 'vitest'
import {
  agregarCuadroSiEsNuevo,
  contarCuadrosPerdidos,
  crearMarcaInicial,
  indiceEnTiempo,
  tiemposDeCuadrosS,
} from './cuadrosVideo'

describe('tiemposDeCuadrosS', () => {
  it('conserva tiempos irregulares sin rellenarlos', () => {
    const tiemposS = [0, 0.041, 0.07, 0.111]
    expect(tiemposDeCuadrosS(tiemposS)).toEqual([0, 0.041, 0.07, 0.111])
  })
})

describe('agregarCuadroSiEsNuevo', () => {
  it('numera el primer cuadro en 1 y guarda su tiempo real', () => {
    expect(agregarCuadroSiEsNuevo([], 0.033)).toEqual([
      { numeroCuadro: 1, tiempoS: 0.033 },
    ])
  })

  it('no duplica un cuadro si el tiempo no avanzó', () => {
    const iniciales = [{ numeroCuadro: 1, tiempoS: 0.033 }]
    expect(agregarCuadroSiEsNuevo(iniciales, 0.033)).toEqual(iniciales)
  })

  it('agrega el siguiente cuadro con el tiempo irregular recibido', () => {
    const iniciales = [{ numeroCuadro: 1, tiempoS: 0.033 }]
    expect(agregarCuadroSiEsNuevo(iniciales, 0.07)).toEqual([
      { numeroCuadro: 1, tiempoS: 0.033 },
      { numeroCuadro: 2, tiempoS: 0.07 },
    ])
  })
})

describe('crearMarcaInicial', () => {
  it('asocia la marca al Cuadro 1 y a su tiempo real', () => {
    const cuadros = [
      { numeroCuadro: 1, tiempoS: 0 },
      { numeroCuadro: 2, tiempoS: 0.032 },
    ]
    expect(crearMarcaInicial(cuadros, { xPx: 233, yPx: 415 })).toEqual({
      xPx: 233,
      yPx: 415,
      numeroCuadro: 1,
      tiempoS: 0,
    })
  })

  it('devuelve null si no hay cuadros leídos', () => {
    expect(crearMarcaInicial([], { xPx: 233, yPx: 415 })).toBeNull()
  })
})

describe('indiceEnTiempo', () => {
  const tiemposS = [0, 0.032, 0.07, 0.1]

  it('encuentra el cuadro que corresponde a un tiempo', () => {
    expect(indiceEnTiempo(tiemposS, 0)).toBe(0)
    expect(indiceEnTiempo(tiemposS, 0.032)).toBe(1)
    expect(indiceEnTiempo(tiemposS, 0.09)).toBe(2)
    expect(indiceEnTiempo(tiemposS, 5)).toBe(3)
  })

  it('devuelve -1 antes del primer cuadro o sin cuadros', () => {
    expect(indiceEnTiempo([0.05, 0.1], 0)).toBe(-1)
    expect(indiceEnTiempo([], 1)).toBe(-1)
  })
})

describe('contarCuadrosPerdidos', () => {
  it('devuelve 0 si presentedFrames avanza de uno en uno', () => {
    expect(contarCuadrosPerdidos([1, 2, 3, 4])).toBe(0)
  })

  it('cuenta los cuadros saltados cuando presentedFrames da un salto', () => {
    expect(contarCuadrosPerdidos([1, 2, 5, 6])).toBe(2)
  })

  it('devuelve 0 si hay menos de dos muestras', () => {
    expect(contarCuadrosPerdidos([1])).toBe(0)
    expect(contarCuadrosPerdidos([])).toBe(0)
  })
})
