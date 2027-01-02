import { videoAPantalla, type TamanoVideo } from '../core/coordenadasVideo.ts'
import { tramosTrayectoria } from '../core/trayectoria.ts'
import type { MuestraBarra } from '../vision/rastreoPlantilla.ts'
import { dibujarMira, leerColores, prepararLienzo } from './marcadorCentro.ts'

const GROSOR_BORDE = 6
const GROSOR_LINEA = 3
const RADIO_PUNTO = 3

export type CapaRastreo = {
  mostrar: (
    muestra: MuestraBarra,
    tamano: TamanoVideo,
    muestras: readonly MuestraBarra[],
    indiceActual: number,
    completa: boolean,
  ) => void
  ocultar: () => void
}

/** Dibuja sobre el video la trayectoria y la marca del cuadro actual. */
export function crearCapaRastreo(visor: HTMLElement): CapaRastreo {
  const lienzo = document.createElement('canvas')
  lienzo.className = 'capa-rastreo'
  lienzo.setAttribute('aria-hidden', 'true')
  lienzo.hidden = true

  const aviso = document.createElement('p')
  aviso.className = 'aviso-perdida'
  aviso.textContent = 'Barra perdida'
  aviso.hidden = true

  visor.append(lienzo, aviso)
  const colores = leerColores(visor)
  let actual: {
    muestra: MuestraBarra
    tamano: TamanoVideo
    muestras: readonly MuestraBarra[]
    indiceActual: number
    completa: boolean
  } | null = null

  function aPantalla(
    punto: { xPx: number; yPx: number },
    caja: { anchoPantallaPx: number; altoPantallaPx: number },
    tamano: TamanoVideo,
  ) {
    return videoAPantalla(
      punto,
      { xPantallaPx: 0, yPantallaPx: 0, ...caja },
      tamano,
    )
  }

  function trazar(
    contexto: CanvasRenderingContext2D,
    puntos: { xPantallaPx: number; yPantallaPx: number }[],
    color: string,
    grosor: number,
  ): void {
    const primero = puntos[0]
    if (!primero) return
    if (puntos.length === 1) {
      const extra = color === colores.fondo ? (GROSOR_BORDE - GROSOR_LINEA) / 2 : 0
      contexto.beginPath()
      contexto.arc(
        primero.xPantallaPx,
        primero.yPantallaPx,
        RADIO_PUNTO + extra,
        0,
        Math.PI * 2,
      )
      contexto.fillStyle = color
      contexto.fill()
      return
    }
    contexto.beginPath()
    contexto.moveTo(primero.xPantallaPx, primero.yPantallaPx)
    for (let i = 1; i < puntos.length; i += 1) {
      const p = puntos[i]
      if (!p) continue
      contexto.lineTo(p.xPantallaPx, p.yPantallaPx)
    }
    contexto.strokeStyle = color
    contexto.lineWidth = grosor
    contexto.lineJoin = 'round'
    contexto.lineCap = 'round'
    contexto.stroke()
  }

  function dibujar(): void {
    if (!actual) return
    const { muestra, tamano, muestras, indiceActual, completa } = actual
    const r = visor.getBoundingClientRect()
    const contexto = prepararLienzo(lienzo, r.width, r.height)
    aviso.hidden = muestra.xPx !== null
    if (!contexto) return

    const caja = { anchoPantallaPx: r.width, altoPantallaPx: r.height }
    const hasta = completa ? muestras.length - 1 : indiceActual
    const tramos = tramosTrayectoria(muestras, hasta)

    for (const tramo of tramos) {
      const enPantalla: { xPantallaPx: number; yPantallaPx: number }[] = []
      for (const punto of tramo) {
        const convertido = aPantalla(punto, caja, tamano)
        if (!convertido) {
          enPantalla.length = 0
          break
        }
        enPantalla.push(convertido)
      }
      if (enPantalla.length === 0) continue
      trazar(contexto, enPantalla, colores.fondo, GROSOR_BORDE)
      trazar(contexto, enPantalla, colores.acento, GROSOR_LINEA)
    }

    if (muestra.xPx === null) return
    const enPantalla = aPantalla(muestra, caja, tamano)
    if (enPantalla) dibujarMira(contexto, enPantalla.xPantallaPx, enPantalla.yPantallaPx, 10, colores)
  }

  new ResizeObserver(dibujar).observe(visor)

  return {
    mostrar: (muestra, tamano, muestras, indiceActual, completa) => {
      actual = { muestra, tamano, muestras, indiceActual, completa }
      lienzo.hidden = false
      dibujar()
    },
    ocultar: () => {
      actual = null
      lienzo.hidden = true
      aviso.hidden = true
    },
  }
}
