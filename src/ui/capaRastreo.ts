import { videoAPantalla, type TamanoVideo } from '../core/coordenadasVideo.ts'
import type { MuestraBarra } from '../vision/rastreoPlantilla.ts'
import { dibujarMira, leerColores, prepararLienzo } from './marcadorCentro.ts'

export type CapaRastreo = {
  mostrar: (muestra: MuestraBarra, tamano: TamanoVideo) => void
  ocultar: () => void
}

/** Dibuja sobre el video la posición rastreada del cuadro actual. */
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
  let actual: { muestra: MuestraBarra; tamano: TamanoVideo } | null = null

  function dibujar(): void {
    if (!actual) return
    const { muestra, tamano } = actual
    const r = visor.getBoundingClientRect()
    const contexto = prepararLienzo(lienzo, r.width, r.height)
    aviso.hidden = muestra.xPx !== null
    if (!contexto || muestra.xPx === null) return
    const punto = videoAPantalla(
      muestra,
      { xPantallaPx: 0, yPantallaPx: 0, anchoPantallaPx: r.width, altoPantallaPx: r.height },
      tamano,
    )
    if (punto) dibujarMira(contexto, punto.xPantallaPx, punto.yPantallaPx, 10, colores)
  }

  new ResizeObserver(dibujar).observe(visor)

  return {
    mostrar: (muestra, tamano) => {
      actual = { muestra, tamano }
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
