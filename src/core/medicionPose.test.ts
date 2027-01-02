import { describe, expect, it } from 'vitest'
import {
  VISIBILITY_MINIMA_PROVISIONAL,
  elegirLadoVisible,
  medirPose,
  puntoNormalizadoAPixeles,
  resumirMedicionPose,
  type CuadroPoseCrudo,
  type LadoPoseCrudo,
  type PuntoPoseCrudo,
} from './medicionPose'

function punto(xPx: number, yPx: number, visibility: number): PuntoPoseCrudo {
  return { xPx, yPx, visibility }
}

function ladoAlineado(visibility: number, dx = 0): LadoPoseCrudo {
  return {
    hombro: punto(100 + dx, 50, visibility),
    cadera: punto(100 + dx, 150, visibility),
    rodilla: punto(100 + dx, 250, visibility),
    tobillo: punto(100 + dx, 350, visibility),
  }
}

function ladoRodilla90(visibility: number): LadoPoseCrudo {
  return {
    hombro: punto(0, 0, visibility),
    cadera: punto(0, 100, visibility),
    rodilla: punto(0, 200, visibility),
    tobillo: punto(100, 200, visibility),
  }
}

function conPose(
  tiempoS: number,
  izquierdo: LadoPoseCrudo,
  derecho: LadoPoseCrudo,
): CuadroPoseCrudo {
  return { tiempoS, hayPose: true, izquierdo, derecho }
}

function sinPose(tiempoS: number): CuadroPoseCrudo {
  return { tiempoS, hayPose: false }
}

describe('puntoNormalizadoAPixeles', () => {
  it('pasa de 0–1 a píxeles respetando ancho y alto distintos', () => {
    expect(puntoNormalizadoAPixeles(0.5, 0.25, 200, 400)).toEqual({ xPx: 100, yPx: 100 })
  })

  it('devuelve null si el tamaño o la coordenada no sirven', () => {
    expect(puntoNormalizadoAPixeles(0.5, 0.5, 0, 400)).toBeNull()
    expect(puntoNormalizadoAPixeles(Number.NaN, 0.5, 200, 400)).toBeNull()
  })
})

describe('elegirLadoVisible', () => {
  it('elige el lado con mayor visibility media en los cuadros con pose', () => {
    const cuadros = [
      conPose(0, ladoAlineado(0.9), ladoAlineado(0.4, 20)),
      conPose(0.04, ladoAlineado(0.8), ladoAlineado(0.3, 20)),
    ]
    expect(elegirLadoVisible(cuadros)).toBe('izquierdo')
  })

  it('no cambia de lado aunque en un cuadro el otro se vea mejor', () => {
    const cuadros = [
      conPose(0, ladoAlineado(0.95), ladoAlineado(0.2, 20)),
      conPose(0.03, ladoAlineado(0.9), ladoAlineado(0.2, 20)),
      conPose(0.07, ladoAlineado(0.7), ladoAlineado(0.85, 20)),
    ]
    expect(elegirLadoVisible(cuadros)).toBe('izquierdo')
  })

  it('ignora los cuadros sin pose al promediar', () => {
    const cuadros = [
      sinPose(0),
      conPose(0.05, ladoAlineado(0.3), ladoAlineado(0.9, 20)),
      sinPose(0.1),
    ]
    expect(elegirLadoVisible(cuadros)).toBe('derecho')
  })

  it('devuelve null si no hay pose o si los lados empatan', () => {
    expect(elegirLadoVisible([sinPose(0), sinPose(0.1)])).toBeNull()
    expect(
      elegirLadoVisible([conPose(0, ladoAlineado(0.8), ladoAlineado(0.8, 20))]),
    ).toBeNull()
  })

  it('cuenta como 0 una visibility ausente al elegir el lado', () => {
    const izquierdo = ladoAlineado(0.9)
    izquierdo.hombro = { xPx: 100, yPx: 50, visibility: undefined }
    const cuadros = [conPose(0, izquierdo, ladoAlineado(0.8, 20))]
    expect(elegirLadoVisible(cuadros)).toBe('derecho')
  })
})

describe('medirPose', () => {
  it('mide ángulos de 180 grados con el lado elegido y conserva tiempos irregulares', () => {
    const cuadros = [
      conPose(0, ladoAlineado(0.9), ladoAlineado(0.2, 30)),
      conPose(0.041, ladoAlineado(0.9), ladoAlineado(0.2, 30)),
      conPose(0.07, ladoAlineado(0.9), ladoAlineado(0.2, 30)),
    ]
    const resultado = medirPose(cuadros)
    expect(resultado.lado).toBe('izquierdo')
    expect(resultado.mediciones.map((m) => m.tiempoS)).toEqual([0, 0.041, 0.07])
    expect(resultado.mediciones[0]?.anguloRodillaGrados).toBeCloseTo(180, 10)
    expect(resultado.mediciones[0]?.anguloCaderaGrados).toBeCloseTo(180, 10)
    expect(resultado.mediciones[0]?.hombro.visibility).toBe(0.9)
    expect(resultado.mediciones[0]?.hombro.xPx).toBe(100)
    expect(resultado.resumen).toEqual({
      cuadros: 3,
      noMedidos: 0,
      sinAnguloRodilla: 0,
      sinAnguloCadera: 0,
      sinPose: 0,
    })
  })

  it('mide 90 grados en rodilla y cadera con un lado en L', () => {
    const lado: LadoPoseCrudo = {
      hombro: punto(0, 0, 0.95),
      cadera: punto(0, 100, 0.95),
      rodilla: punto(100, 100, 0.95),
      tobillo: punto(100, 200, 0.95),
    }
    const resultado = medirPose([conPose(0, lado, ladoAlineado(0.1, 40))])
    expect(resultado.mediciones[0]?.anguloCaderaGrados).toBeCloseTo(90, 10)
    expect(resultado.mediciones[0]?.anguloRodillaGrados).toBeCloseTo(90, 10)
  })

  it('acepta visibility igual al umbral provisional y rechaza la que queda debajo', () => {
    expect(VISIBILITY_MINIMA_PROVISIONAL).toBe(0.5)
    const enUmbral = medirPose([
      conPose(0, ladoRodilla90(0.5), ladoAlineado(0.1, 40)),
    ])
    expect(enUmbral.mediciones[0]?.rodilla.xPx).toBe(0)
    expect(enUmbral.mediciones[0]?.anguloRodillaGrados).toBeCloseTo(90, 10)

    const bajo = ladoRodilla90(0.9)
    bajo.tobillo = punto(100, 200, 0.49)
    const resultado = medirPose([conPose(0, bajo, ladoAlineado(0.1, 40))])
    const medicion = resultado.mediciones[0]
    expect(medicion?.tobillo).toEqual({ xPx: null, yPx: null, visibility: 0.49 })
    expect(medicion?.anguloRodillaGrados).toBeNull()
    expect(medicion?.anguloCaderaGrados).toBeCloseTo(180, 10)
  })

  it('usa el mismo lado en un cuadro donde el otro lado se ve mejor', () => {
    const cuadros = [
      conPose(0, ladoAlineado(0.95), ladoRodilla90(0.2)),
      conPose(0.05, ladoAlineado(0.7), ladoRodilla90(0.99)),
    ]
    const resultado = medirPose(cuadros)
    expect(resultado.lado).toBe('izquierdo')
    expect(resultado.mediciones[1]?.lado).toBe('izquierdo')
    expect(resultado.mediciones[1]?.anguloRodillaGrados).toBeCloseTo(180, 10)
    expect(resultado.mediciones[1]?.hombro.xPx).toBe(100)
  })

  it('deja visibility y ángulos en no medido si no hay pose', () => {
    const resultado = medirPose([
      conPose(0, ladoAlineado(0.9), ladoAlineado(0.2, 20)),
      sinPose(0.033),
    ])
    const perdido = resultado.mediciones[1]
    expect(perdido?.hayPose).toBe(false)
    expect(perdido?.hombro).toEqual({ xPx: null, yPx: null, visibility: null })
    expect(perdido?.anguloRodillaGrados).toBeNull()
    expect(perdido?.anguloCaderaGrados).toBeNull()
    expect(resultado.resumen).toEqual({
      cuadros: 2,
      noMedidos: 1,
      sinAnguloRodilla: 1,
      sinAnguloCadera: 1,
      sinPose: 1,
    })
  })

  it('si los lados empatan no elige lado ni inventa ángulos', () => {
    const resultado = medirPose([
      conPose(0, ladoAlineado(0.8), ladoAlineado(0.8, 20)),
    ])
    expect(resultado.lado).toBeNull()
    expect(resultado.mediciones[0]?.hayPose).toBe(true)
    expect(resultado.mediciones[0]?.anguloRodillaGrados).toBeNull()
    expect(resultado.resumen.sinPose).toBe(0)
    expect(resultado.resumen.sinAnguloRodilla).toBe(1)
    expect(resultado.resumen.noMedidos).toBe(1)
  })

  it('trata una visibility ausente como punto no medido', () => {
    const izquierdo = ladoAlineado(0.9)
    izquierdo.rodilla = { xPx: 100, yPx: 250, visibility: undefined }
    const resultado = medirPose([conPose(0, izquierdo, ladoAlineado(0.2, 20))])
    expect(resultado.lado).toBe('izquierdo')
    expect(resultado.mediciones[0]?.rodilla).toEqual({
      xPx: null,
      yPx: null,
      visibility: null,
    })
    expect(resultado.mediciones[0]?.anguloRodillaGrados).toBeNull()
    expect(resultado.mediciones[0]?.anguloCaderaGrados).toBeNull()
  })
})

describe('resumirMedicionPose', () => {
  it('desglosa sin rodilla, sin cadera y sin pose por separado', () => {
    const sinTobillo = ladoAlineado(0.9)
    sinTobillo.tobillo = punto(100, 350, 0.1)
    const sinHombro = ladoAlineado(0.9)
    sinHombro.hombro = punto(100, 50, 0.2)
    const resultado = medirPose([
      conPose(0, ladoAlineado(0.9), ladoAlineado(0.1, 20)),
      conPose(0.02, sinTobillo, ladoAlineado(0.1, 20)),
      conPose(0.05, sinHombro, ladoAlineado(0.1, 20)),
      sinPose(0.09),
    ])
    expect(resumirMedicionPose(resultado.mediciones)).toEqual({
      cuadros: 4,
      noMedidos: 3,
      sinAnguloRodilla: 2,
      sinAnguloCadera: 2,
      sinPose: 1,
    })
  })
})
