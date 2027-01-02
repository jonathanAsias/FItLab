import { describe, expect, it } from 'vitest'
import {
  CONFIG_RASTREO,
  crearRastreador,
  resumirRastreo,
  rastrearSecuencia,
  rgbaAGris,
  tamanoDeTrabajo,
  type ConfigRastreo,
  type ImagenGris,
} from './rastreoPlantilla'

const ANCHO = 200
const ALTO = 240

const config: ConfigRastreo = {
  ...CONFIG_RASTREO,
  ladoPlantillaFraccion: 0.15, // 30 px
  radioBusquedaFraccion: 0.1, // 20 px
  velocidadBusquedaFraccionS: 0.5, // 100 px/s
  radioMaximoFraccion: 0.25, // 50 px
}

function ruido(semilla: number): () => number {
  let s = semilla
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** Disco con anillo, centro claro y una marca asimétrica. */
function patronDisco(dx: number, dy: number): number | null {
  const r = Math.hypot(dx, dy)
  if (r > 18) return null
  if (r < 4) return 230
  if (r > 13) return 170
  if (dx > 5 && dy < 0) return 200
  return 40
}

function patronRayas(dx: number, dy: number): number {
  return Math.floor((dx + dy + 100) / 4) % 2 === 0 ? 220 : 30
}

type Objeto = { x: number; y: number; patron?: (dx: number, dy: number) => number | null }

function escena(
  objetos: Objeto[],
  opciones: { ruido?: number; brillo?: number; semilla?: number } = {},
): ImagenGris {
  const aleatorio = ruido(opciones.semilla ?? 1)
  const datos = new Uint8Array(ANCHO * ALTO)
  for (let y = 0; y < ALTO; y += 1) {
    for (let x = 0; x < ANCHO; x += 1) {
      let valor = 100 + ((x * 7 + y * 3) % 11)
      for (const o of objetos) {
        const dx = x - o.x
        const dy = y - o.y
        if (Math.abs(dx) <= 18 && Math.abs(dy) <= 18) {
          const p = (o.patron ?? patronDisco)(dx, dy)
          if (p !== null) valor = p
        }
      }
      valor += (opciones.brillo ?? 0) + (aleatorio() - 0.5) * 2 * (opciones.ruido ?? 0)
      datos[y * ANCHO + x] = Math.max(0, Math.min(255, Math.round(valor)))
    }
  }
  return { anchoPx: ANCHO, altoPx: ALTO, datos }
}

function iniciar(x = 100, y = 60, escala = 1) {
  const rastreador = crearRastreador(escena([{ x, y }]), { xPx: x * escala, yPx: y * escala }, 0, {
    config,
    escalaX: escala,
    escalaY: escala,
  })
  if (!rastreador) throw new Error('No se creó el rastreador')
  return rastreador
}

describe('rgbaAGris', () => {
  it('convierte RGBA a luminancia', () => {
    const gris = rgbaAGris(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2, 1)
    expect(Array.from(gris.datos)).toEqual([255, 0])
  })
})

describe('rastreo por plantilla', () => {
  it('registra el primer cuadro en el punto marcado', () => {
    expect(iniciar().muestraInicial).toEqual({ tiempoS: 0, xPx: 100, yPx: 60, confianza: 1 })
  })

  it('sigue un objeto que baja y sube', () => {
    const r = iniciar()
    for (let i = 1; i <= 40; i += 1) {
      const x = Math.round(100 + 10 * Math.sin(i / 6))
      const y = Math.round(60 + 100 * Math.sin((Math.PI * i) / 40))
      const m = r.rastrear(escena([{ x, y }]), i / 30)
      expect(m.tiempoS).toBe(i / 30)
      expect(m.xPx).toBeCloseTo(x, 0)
      expect(m.yPx).toBeCloseTo(y, 0)
      expect(m.confianza).toBeGreaterThan(0.9)
    }
  })

  it('tolera ruido y cambios de brillo', () => {
    const r = iniciar()
    const m = r.rastrear(escena([{ x: 104, y: 67 }], { ruido: 15, brillo: -20, semilla: 7 }), 0.033)
    expect(m.xPx).toBeCloseTo(104, 0)
    expect(m.yPx).toBeCloseTo(67, 0)
    expect(m.confianza).toBeGreaterThan(config.confianzaMinima)
  })

  it('devuelve coordenadas en píxeles del video original', () => {
    const r = iniciar(100, 60, 2)
    const m = r.rastrear(escena([{ x: 103, y: 70 }]), 0.033)
    expect(m.xPx).toBeCloseTo(206, 0)
    expect(m.yPx).toBeCloseTo(140, 0)
  })

  it('marca barra perdida sin posición cuando el objeto desaparece', () => {
    const r = iniciar()
    const m = r.rastrear(escena([]), 0.033)
    expect(m).toMatchObject({ tiempoS: 0.033, xPx: null, yPx: null })
    expect(m.confianza).toBeGreaterThanOrEqual(0)
    expect(m.confianza).toBeLessThan(config.confianzaMinima)
  })

  it('marca barra perdida si aparece otro objeto distinto', () => {
    const r = iniciar()
    const m = r.rastrear(escena([{ x: 100, y: 60, patron: patronRayas }]), 0.033)
    expect(m.xPx).toBeNull()
    expect(m.yPx).toBeNull()
  })

  it('no busca lejos de la posición anterior', () => {
    const r = iniciar()
    const m = r.rastrear(escena([{ x: 100, y: 180 }]), 0.033)
    expect(m.xPx).toBeNull()
  })

  it('recupera el objeto cerca de la última posición medida', () => {
    const r = iniciar()
    r.rastrear(escena([{ x: 100, y: 70 }]), 0.033)
    expect(r.rastrear(escena([]), 0.066).xPx).toBeNull()
    expect(r.rastrear(escena([]), 0.1).xPx).toBeNull()
    const m = r.rastrear(escena([{ x: 102, y: 75 }]), 0.133)
    expect(m.xPx).toBeCloseTo(102, 0)
    expect(m.yPx).toBeCloseTo(75, 0)
  })

  it('amplía la búsqueda cuando pasa más tiempo entre cuadros', () => {
    const lejos = escena([{ x: 100, y: 100 }])
    expect(iniciar().rastrear(lejos, 0.033).xPx).toBeNull()
    expect(iniciar().rastrear(lejos, 0.45).yPx).toBeCloseTo(100, 0)
  })

  it('mantiene la plantilla original aunque la imagen cambie poco a poco', () => {
    const r = iniciar()
    let ultima = r.muestraInicial
    for (let i = 1; i <= 30; i += 1) {
      const mezcla = i / 30
      const patron = (dx: number, dy: number): number =>
        (1 - mezcla) * (patronDisco(dx, dy) ?? 100) + mezcla * patronRayas(dx, dy)
      ultima = r.rastrear(escena([{ x: 100, y: 60, patron }]), i / 30)
    }
    expect(ultima.xPx).toBeNull()
    expect(r.rastrear(escena([{ x: 100, y: 60 }]), 1.1).confianza).toBeGreaterThan(0.95)
  })

  it('sigue un objeto alargado que gira mientras se mueve', () => {
    const barra = (angulo: number) => (dx: number, dy: number): number | null => {
      const u = Math.cos(angulo) * dx + Math.sin(angulo) * dy
      const v = -Math.sin(angulo) * dx + Math.cos(angulo) * dy
      if (Math.hypot(dx, dy) < 6) return Math.hypot(dx, dy) < 3 ? 240 : 60
      if (u < 0 && u > -18 && Math.abs(v) < 4) return 210
      if (Math.abs(u - 9) < 3 && Math.abs(v) < 8) return 30
      return Math.hypot(dx, dy) < 18 ? 120 : null
    }
    const r = crearRastreador(
      escena([{ x: 100, y: 60, patron: barra(0) }]),
      { xPx: 100, yPx: 60 },
      0,
      { config },
    )
    if (!r) throw new Error('No se creó el rastreador')
    for (let i = 1; i <= 30; i += 1) {
      const y = 60 + i * 3
      const m = r.rastrear(escena([{ x: 100, y, patron: barra((i * 2 * Math.PI) / 180) }]), i / 30)
      expect(Math.abs((m.xPx ?? Infinity) - 100)).toBeLessThanOrEqual(1.5)
      expect(Math.abs((m.yPx ?? Infinity) - y)).toBeLessThanOrEqual(1.5)
    }
  })

  it('sigue el objeto junto al borde de la imagen', () => {
    const r = iniciar(8, 60)
    const m = r.rastrear(escena([{ x: 10, y: 66 }]), 0.033)
    expect(m.xPx).toBeCloseTo(10, 0)
    expect(m.yPx).toBeCloseTo(66, 0)
  })

  it('no crea plantilla en una zona sin contraste', () => {
    const plana: ImagenGris = { anchoPx: ANCHO, altoPx: ALTO, datos: new Uint8Array(ANCHO * ALTO).fill(90) }
    expect(crearRastreador(plana, { xPx: 100, yPx: 100 }, 0, { config })).toBeNull()
  })
})

describe('tamanoDeTrabajo', () => {
  it('reduce conservando la proporción y nunca amplía', () => {
    expect(tamanoDeTrabajo(1080, 1920, 270)).toEqual({ anchoPx: 270, altoPx: 480 })
    expect(tamanoDeTrabajo(1920, 1080, 270)).toEqual({ anchoPx: 480, altoPx: 270 })
    expect(tamanoDeTrabajo(200, 100, 270)).toEqual({ anchoPx: 200, altoPx: 100 })
  })
})

describe('rastrearSecuencia', () => {
  it('entrega una muestra por cuadro con su tiempo, aun si falta una imagen', async () => {
    const tiemposS = [0, 0.04, 0.07, 0.13]
    const imagenes = [escena([{ x: 100, y: 64 }]), null, escena([{ x: 100, y: 72 }])]
    const muestras = await rastrearSecuencia(iniciar(), tiemposS, async (entregar) => {
      imagenes.forEach((img, i) => entregar(i + 1, img))
    })
    expect(muestras?.map((m) => m.tiempoS)).toEqual(tiemposS)
    expect(muestras?.[2]).toEqual({ tiempoS: 0.07, xPx: null, yPx: null, confianza: 0 })
    expect(muestras?.[3]?.yPx).toBeCloseTo(72, 0)
  })

  it('devuelve null si se cancela', async () => {
    const muestras = await rastrearSecuencia(iniciar(), [0, 0.04], async () => {}, {
      estaCancelado: () => true,
    })
    expect(muestras).toBeNull()
  })
})

describe('resumirRastreo', () => {
  it('cuenta cuadros rastreados y perdidos', () => {
    expect(
      resumirRastreo([
        { tiempoS: 0, xPx: 1, yPx: 2, confianza: 1 },
        { tiempoS: 0.1, xPx: null, yPx: null, confianza: 0.2 },
        { tiempoS: 0.2, xPx: 1, yPx: 3, confianza: 0.8 },
      ]),
    ).toEqual({ rastreados: 2, perdidos: 1 })
  })
})
