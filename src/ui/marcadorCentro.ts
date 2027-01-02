import {
  areaVisibleEnPantalla,
  limitarAVideo,
  pantallaAVideo,
  redondearAPixel,
  videoAPantalla,
  type PuntoPantalla,
  type PuntoVideo,
  type RectanguloPantalla,
  type TamanoVideo,
} from '../core/coordenadasVideo.ts'

const AUMENTO_LUPA = 3
const DIAMETRO_LUPA_PX = 128
const SEPARACION_DEDO_PX = 36
const MARGEN_LUPA_PX = 6

export type MarcadorCentro = {
  /** Muestra el primer cuadro y activa la marca. */
  iniciar: (cuadro: HTMLCanvasElement) => void
  /** Vuelve a mostrar el primer cuadro, borra la marca y espera otra. */
  volverAMarcar: () => void
  /** Oculta el primer cuadro y conserva la marca. */
  ocultar: () => void
  /** Descarta el cuadro y la marca. */
  limpiar: () => void
  obtenerPunto: () => PuntoVideo | null
  obtenerTamano: () => TamanoVideo | null
}

export type Colores = { acento: string; fondo: string; texto: string }

export function leerColores(elemento: HTMLElement): Colores {
  const estilo = getComputedStyle(elemento)
  const leer = (nombre: string): string => estilo.getPropertyValue(nombre).trim()
  return {
    acento: leer('--color-acento'),
    fondo: leer('--color-fondo'),
    texto: leer('--color-texto'),
  }
}

export function prepararLienzo(
  lienzo: HTMLCanvasElement,
  anchoPx: number,
  altoPx: number,
): CanvasRenderingContext2D | null {
  const densidad = window.devicePixelRatio || 1
  const ancho = Math.round(anchoPx * densidad)
  const alto = Math.round(altoPx * densidad)
  if (lienzo.width !== ancho || lienzo.height !== alto) {
    lienzo.width = ancho
    lienzo.height = alto
  }
  const contexto = lienzo.getContext('2d')
  if (!contexto) {
    return null
  }
  contexto.setTransform(densidad, 0, 0, densidad, 0, 0)
  contexto.clearRect(0, 0, anchoPx, altoPx)
  return contexto
}

/** Mira con el centro despejado y contorno oscuro para verse sobre cualquier fondo. */
export function dibujarMira(
  contexto: CanvasRenderingContext2D,
  x: number,
  y: number,
  radio: number,
  colores: Colores,
): void {
  const hueco = radio * 0.35
  const trazar = (): void => {
    contexto.beginPath()
    contexto.arc(x, y, radio, 0, Math.PI * 2)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      contexto.moveTo(x + dx * hueco, y + dy * hueco)
      contexto.lineTo(x + dx * (radio + 5), y + dy * (radio + 5))
    }
    contexto.stroke()
  }
  contexto.strokeStyle = colores.fondo
  contexto.lineWidth = 4
  trazar()
  contexto.strokeStyle = colores.acento
  contexto.lineWidth = 2
  trazar()

  contexto.beginPath()
  contexto.arc(x, y, 1.5, 0, Math.PI * 2)
  contexto.fillStyle = colores.texto
  contexto.fill()
  contexto.lineWidth = 1
  contexto.strokeStyle = colores.fondo
  contexto.stroke()
}

function acotar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), Math.max(minimo, maximo))
}

export function crearMarcadorCentro(
  visor: HTMLElement,
  opciones: {
    alMover: (punto: PuntoVideo | null) => void
    alMarcar: (punto: PuntoVideo) => void
    alTocarFuera: () => void
  },
): MarcadorCentro {
  const lienzo = document.createElement('canvas')
  lienzo.className = 'lienzo-marca'
  lienzo.setAttribute('role', 'img')
  lienzo.setAttribute('aria-label', 'Primer cuadro del video')
  lienzo.hidden = true

  const lupa = document.createElement('canvas')
  lupa.className = 'lupa'
  lupa.setAttribute('aria-hidden', 'true')
  lupa.hidden = true

  visor.append(lienzo, lupa)
  const colores = leerColores(visor)

  let cuadro: HTMLCanvasElement | null = null
  let tamano: TamanoVideo | null = null
  let punto: PuntoVideo | null = null
  let provisional: PuntoVideo | null = null
  let punteroActivo: number | null = null
  let esperandoMarca = false

  function cajaEnPantalla(): RectanguloPantalla {
    const r = lienzo.getBoundingClientRect()
    return {
      xPantallaPx: r.left,
      yPantallaPx: r.top,
      anchoPantallaPx: r.width,
      altoPantallaPx: r.height,
    }
  }

  function cajaLocal(): RectanguloPantalla {
    return { ...cajaEnPantalla(), xPantallaPx: 0, yPantallaPx: 0 }
  }

  function dibujarLupa(
    centro: PuntoVideo,
    enPantalla: PuntoPantalla,
    caja: RectanguloPantalla,
    escala: number,
    sigueAlDedo: boolean,
  ): void {
    if (!cuadro) {
      return
    }
    const ancho = caja.anchoPantallaPx
    const alto = caja.altoPantallaPx
    const diametro = Math.min(DIAMETRO_LUPA_PX, Math.min(ancho, alto) * 0.45)
    const radio = diametro / 2
    const contexto = prepararLienzo(lupa, diametro, diametro)
    if (!contexto) {
      return
    }

    let x: number
    let y: number
    let minimoY = 0
    if (sigueAlDedo) {
      // Puede sobresalir por encima del visor para quedar sobre el dedo.
      minimoY = Math.min(0, MARGEN_LUPA_PX - visor.getBoundingClientRect().top)
      x = enPantalla.xPantallaPx - radio
      y = enPantalla.yPantallaPx - SEPARACION_DEDO_PX - diametro
      if (y < minimoY) {
        // Sin espacio arriba: a un lado del dedo, hacia donde haya más sitio.
        const aLaDerecha = enPantalla.xPantallaPx < ancho / 2
        x = aLaDerecha
          ? enPantalla.xPantallaPx + SEPARACION_DEDO_PX
          : enPantalla.xPantallaPx - SEPARACION_DEDO_PX - diametro
        y = enPantalla.yPantallaPx - radio
      }
    } else {
      // Ya marcado: en la esquina opuesta para revisar la marca.
      x = enPantalla.xPantallaPx < ancho / 2 ? ancho - diametro - MARGEN_LUPA_PX : MARGEN_LUPA_PX
      y = enPantalla.yPantallaPx < alto / 2 ? alto - diametro - MARGEN_LUPA_PX : MARGEN_LUPA_PX
    }
    x = acotar(x, 0, ancho - diametro)
    y = acotar(y, minimoY, alto - diametro)

    lupa.style.width = `${diametro}px`
    lupa.style.height = `${diametro}px`
    lupa.style.transform = `translate(${x}px, ${y}px)`
    lupa.hidden = false

    contexto.fillStyle = colores.fondo
    contexto.fillRect(0, 0, diametro, diametro)
    const escalaLupa = escala * AUMENTO_LUPA
    contexto.drawImage(
      cuadro,
      radio - centro.xPx * escalaLupa,
      radio - centro.yPx * escalaLupa,
      cuadro.width * escalaLupa,
      cuadro.height * escalaLupa,
    )
    dibujarMira(contexto, radio, radio, 16, colores)
  }

  function dibujar(): void {
    if (!cuadro || !tamano || lienzo.hidden) {
      return
    }
    const caja = cajaLocal()
    const area = areaVisibleEnPantalla(caja, tamano)
    const contexto = prepararLienzo(lienzo, caja.anchoPantallaPx, caja.altoPantallaPx)
    if (!area || !contexto) {
      lupa.hidden = true
      return
    }

    contexto.drawImage(
      cuadro,
      area.xPantallaPx,
      area.yPantallaPx,
      area.anchoPantallaPx,
      area.altoPantallaPx,
    )

    const visible = provisional ?? punto
    const enPantalla = visible && videoAPantalla(visible, caja, tamano)
    if (!visible || !enPantalla) {
      lupa.hidden = true
      return
    }
    dibujarMira(contexto, enPantalla.xPantallaPx, enPantalla.yPantallaPx, 10, colores)
    dibujarLupa(
      visible,
      enPantalla,
      caja,
      area.anchoPantallaPx / tamano.anchoPx,
      provisional !== null,
    )
  }

  function toqueDe(evento: PointerEvent): PuntoPantalla {
    return { xPantallaPx: evento.clientX, yPantallaPx: evento.clientY }
  }

  function puntoArrastrado(evento: PointerEvent): PuntoVideo | null {
    const convertido = tamano && limitarAVideo(toqueDe(evento), cajaEnPantalla(), tamano)
    return convertido && tamano ? redondearAPixel(convertido, tamano) : provisional
  }

  function soltarPuntero(): void {
    if (punteroActivo !== null && lienzo.hasPointerCapture(punteroActivo)) {
      lienzo.releasePointerCapture(punteroActivo)
    }
    punteroActivo = null
    provisional = null
  }

  function esperarMarca(valor: boolean): void {
    esperandoMarca = valor
    lienzo.classList.toggle('lienzo-marca--activo', valor)
  }

  lienzo.addEventListener('pointerdown', (evento) => {
    if (!esperandoMarca || !tamano || punteroActivo !== null || evento.button !== 0) {
      return
    }
    const inicial = pantallaAVideo(toqueDe(evento), cajaEnPantalla(), tamano)
    if (!inicial) {
      opciones.alTocarFuera()
      return
    }
    evento.preventDefault()
    punteroActivo = evento.pointerId
    lienzo.setPointerCapture(evento.pointerId)
    provisional = redondearAPixel(inicial, tamano)
    opciones.alMover(provisional)
    dibujar()
  })

  lienzo.addEventListener('pointermove', (evento) => {
    if (evento.pointerId !== punteroActivo || !tamano) {
      return
    }
    provisional = puntoArrastrado(evento)
    opciones.alMover(provisional)
    dibujar()
  })

  lienzo.addEventListener('pointerup', (evento) => {
    if (evento.pointerId !== punteroActivo || !tamano) {
      return
    }
    const elegido = puntoArrastrado(evento)
    soltarPuntero()
    if (elegido) {
      punto = elegido
      esperarMarca(false)
      opciones.alMarcar({ ...elegido })
    }
    dibujar()
  })

  const cancelar = (evento: PointerEvent): void => {
    if (evento.pointerId !== punteroActivo) {
      return
    }
    soltarPuntero()
    opciones.alMover(null)
    dibujar()
  }
  lienzo.addEventListener('pointercancel', cancelar)
  lienzo.addEventListener('lostpointercapture', cancelar)
  lienzo.addEventListener('contextmenu', (evento) => {
    if (esperandoMarca) {
      evento.preventDefault()
    }
  })

  new ResizeObserver(dibujar).observe(visor)

  function volverAMarcar(): void {
    if (!cuadro) {
      return
    }
    soltarPuntero()
    punto = null
    lienzo.hidden = false
    esperarMarca(true)
    dibujar()
  }

  function ocultar(): void {
    soltarPuntero()
    esperarMarca(false)
    lienzo.hidden = true
    lupa.hidden = true
  }

  return {
    iniciar: (nuevoCuadro) => {
      cuadro = nuevoCuadro
      tamano = { anchoPx: nuevoCuadro.width, altoPx: nuevoCuadro.height }
      volverAMarcar()
    },
    volverAMarcar,
    ocultar,
    limpiar: () => {
      ocultar()
      cuadro = null
      tamano = null
      punto = null
    },
    obtenerPunto: () => (punto ? { ...punto } : null),
    obtenerTamano: () => (tamano ? { ...tamano } : null),
  }
}
