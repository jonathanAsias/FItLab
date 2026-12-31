/** Punto en píxeles del video original, con origen en la esquina superior izquierda. */
export type PuntoVideo = {
  xPx: number
  yPx: number
}

export type TamanoVideo = {
  anchoPx: number
  altoPx: number
}

/** Punto en píxeles CSS de la pantalla. */
export type PuntoPantalla = {
  xPantallaPx: number
  yPantallaPx: number
}

export type RectanguloPantalla = PuntoPantalla & {
  anchoPantallaPx: number
  altoPantallaPx: number
}

function esMedidaValida(valor: number): boolean {
  return Number.isFinite(valor) && valor > 0
}

function esPuntoValido(x: number, y: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y)
}

function limitar(valor: number, maximo: number): number {
  return Math.min(Math.max(valor, 0), maximo)
}

/**
 * Área que ocupa la imagen dentro de la caja cuando se ajusta completa
 * y centrada, como `object-fit: contain`.
 */
export function areaVisibleEnPantalla(
  caja: RectanguloPantalla,
  video: TamanoVideo,
): RectanguloPantalla | null {
  if (
    !esMedidaValida(caja.anchoPantallaPx) ||
    !esMedidaValida(caja.altoPantallaPx) ||
    !esMedidaValida(video.anchoPx) ||
    !esMedidaValida(video.altoPx) ||
    !esPuntoValido(caja.xPantallaPx, caja.yPantallaPx)
  ) {
    return null
  }

  const limitaElAncho =
    caja.anchoPantallaPx * video.altoPx <= caja.altoPantallaPx * video.anchoPx
  const anchoPantallaPx = limitaElAncho
    ? caja.anchoPantallaPx
    : (caja.altoPantallaPx * video.anchoPx) / video.altoPx
  const altoPantallaPx = limitaElAncho
    ? (caja.anchoPantallaPx * video.altoPx) / video.anchoPx
    : caja.altoPantallaPx

  return {
    xPantallaPx: caja.xPantallaPx + (caja.anchoPantallaPx - anchoPantallaPx) / 2,
    yPantallaPx: caja.yPantallaPx + (caja.altoPantallaPx - altoPantallaPx) / 2,
    anchoPantallaPx,
    altoPantallaPx,
  }
}

function convertir(
  toque: PuntoPantalla,
  caja: RectanguloPantalla,
  video: TamanoVideo,
): PuntoVideo | null {
  const area = areaVisibleEnPantalla(caja, video)
  if (!area || !esPuntoValido(toque.xPantallaPx, toque.yPantallaPx)) {
    return null
  }

  return {
    xPx: ((toque.xPantallaPx - area.xPantallaPx) * video.anchoPx) / area.anchoPantallaPx,
    yPx: ((toque.yPantallaPx - area.yPantallaPx) * video.altoPx) / area.altoPantallaPx,
  }
}

/** Convierte un toque en pantalla a píxeles del video. Devuelve null fuera de la imagen. */
export function pantallaAVideo(
  toque: PuntoPantalla,
  caja: RectanguloPantalla,
  video: TamanoVideo,
): PuntoVideo | null {
  const punto = convertir(toque, caja, video)
  if (
    !punto ||
    punto.xPx < 0 ||
    punto.yPx < 0 ||
    punto.xPx > video.anchoPx ||
    punto.yPx > video.altoPx
  ) {
    return null
  }
  return punto
}

/** Igual que `pantallaAVideo`, pero lleva al borde un punto que sale de la imagen. */
export function limitarAVideo(
  toque: PuntoPantalla,
  caja: RectanguloPantalla,
  video: TamanoVideo,
): PuntoVideo | null {
  const punto = convertir(toque, caja, video)
  if (!punto) {
    return null
  }
  return {
    xPx: limitar(punto.xPx, video.anchoPx),
    yPx: limitar(punto.yPx, video.altoPx),
  }
}

/** Lleva el punto al píxel entero más cercano dentro del video. */
export function redondearAPixel(punto: PuntoVideo, video: TamanoVideo): PuntoVideo {
  return {
    xPx: limitar(Math.round(punto.xPx), video.anchoPx - 1),
    yPx: limitar(Math.round(punto.yPx), video.altoPx - 1),
  }
}

/** Convierte un punto del video a su posición en pantalla. */
export function videoAPantalla(
  punto: PuntoVideo,
  caja: RectanguloPantalla,
  video: TamanoVideo,
): PuntoPantalla | null {
  const area = areaVisibleEnPantalla(caja, video)
  if (!area || !esPuntoValido(punto.xPx, punto.yPx)) {
    return null
  }

  return {
    xPantallaPx: area.xPantallaPx + (punto.xPx * area.anchoPantallaPx) / video.anchoPx,
    yPantallaPx: area.yPantallaPx + (punto.yPx * area.altoPantallaPx) / video.altoPx,
  }
}
