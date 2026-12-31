import { describe, expect, it } from 'vitest'
import {
  areaVisibleEnPantalla,
  limitarAVideo,
  pantallaAVideo,
  redondearAPixel,
  videoAPantalla,
} from './coordenadasVideo'

// Video vertical 1080x1920 en una caja de 300x400 desplazada en la página.
// Escala 400/1920 -> imagen de 225x400 con 37.5 px de franja a cada lado.
const videoVertical = { anchoPx: 1080, altoPx: 1920 }
const cajaVertical = {
  xPantallaPx: 20,
  yPantallaPx: 100,
  anchoPantallaPx: 300,
  altoPantallaPx: 400,
}

// Video horizontal 1920x1080 en una caja de 320x400.
// Imagen de 320x180 con 110 px de franja arriba y abajo.
const videoHorizontal = { anchoPx: 1920, altoPx: 1080 }
const cajaHorizontal = {
  xPantallaPx: 0,
  yPantallaPx: 50,
  anchoPantallaPx: 320,
  altoPantallaPx: 400,
}

describe('areaVisibleEnPantalla', () => {
  it('centra un video vertical y deja franjas a los lados', () => {
    expect(areaVisibleEnPantalla(cajaVertical, videoVertical)).toEqual({
      xPantallaPx: 57.5,
      yPantallaPx: 100,
      anchoPantallaPx: 225,
      altoPantallaPx: 400,
    })
  })

  it('centra un video horizontal y deja franjas arriba y abajo', () => {
    expect(areaVisibleEnPantalla(cajaHorizontal, videoHorizontal)).toEqual({
      xPantallaPx: 0,
      yPantallaPx: 160,
      anchoPantallaPx: 320,
      altoPantallaPx: 180,
    })
  })

  it('devuelve null si el video o la caja no tienen tamaño', () => {
    expect(areaVisibleEnPantalla(cajaVertical, { anchoPx: 0, altoPx: 0 })).toBeNull()
    expect(
      areaVisibleEnPantalla({ ...cajaVertical, altoPantallaPx: 0 }, videoVertical),
    ).toBeNull()
    expect(
      areaVisibleEnPantalla(cajaVertical, { anchoPx: Number.NaN, altoPx: 1920 }),
    ).toBeNull()
  })
})

describe('pantallaAVideo', () => {
  it('convierte la esquina superior izquierda de la imagen en el origen', () => {
    expect(
      pantallaAVideo({ xPantallaPx: 57.5, yPantallaPx: 100 }, cajaVertical, videoVertical),
    ).toEqual({ xPx: 0, yPx: 0 })
  })

  it('descuenta las franjas laterales de un video vertical', () => {
    const punto = pantallaAVideo(
      { xPantallaPx: 57.5 + 56.25, yPantallaPx: 100 + 300 },
      cajaVertical,
      videoVertical,
    )
    expect(punto?.xPx).toBeCloseTo(270, 6)
    expect(punto?.yPx).toBeCloseTo(1440, 6)
  })

  it('descuenta las franjas superior e inferior de un video horizontal', () => {
    const punto = pantallaAVideo(
      { xPantallaPx: 80, yPantallaPx: 160 + 45 },
      cajaHorizontal,
      videoHorizontal,
    )
    expect(punto?.xPx).toBeCloseTo(480, 6)
    expect(punto?.yPx).toBeCloseTo(270, 6)
  })

  it('da el mismo punto del video con distintos tamaños de pantalla', () => {
    const pequena = { xPantallaPx: 0, yPantallaPx: 0, anchoPantallaPx: 108, altoPantallaPx: 192 }
    const grande = { xPantallaPx: 10, yPantallaPx: 30, anchoPantallaPx: 540, altoPantallaPx: 960 }
    const a = pantallaAVideo({ xPantallaPx: 27, yPantallaPx: 96 }, pequena, videoVertical)
    const b = pantallaAVideo({ xPantallaPx: 145, yPantallaPx: 510 }, grande, videoVertical)
    expect(a?.xPx).toBeCloseTo(270, 6)
    expect(a?.yPx).toBeCloseTo(960, 6)
    expect(b?.xPx).toBeCloseTo(270, 6)
    expect(b?.yPx).toBeCloseTo(960, 6)
  })

  it('devuelve null si el toque cae en una franja o fuera de la caja', () => {
    expect(
      pantallaAVideo({ xPantallaPx: 30, yPantallaPx: 200 }, cajaVertical, videoVertical),
    ).toBeNull()
    expect(
      pantallaAVideo({ xPantallaPx: 100, yPantallaPx: 100 }, cajaHorizontal, videoHorizontal),
    ).toBeNull()
    expect(
      pantallaAVideo({ xPantallaPx: 100, yPantallaPx: 600 }, cajaVertical, videoVertical),
    ).toBeNull()
  })

  it('devuelve null si faltan dimensiones o el toque no es válido', () => {
    expect(
      pantallaAVideo({ xPantallaPx: 100, yPantallaPx: 200 }, cajaVertical, {
        anchoPx: 0,
        altoPx: 1920,
      }),
    ).toBeNull()
    expect(
      pantallaAVideo({ xPantallaPx: Number.NaN, yPantallaPx: 200 }, cajaVertical, videoVertical),
    ).toBeNull()
  })
})

describe('limitarAVideo', () => {
  it('coincide con pantallaAVideo dentro de la imagen', () => {
    const toque = { xPantallaPx: 120, yPantallaPx: 250 }
    expect(limitarAVideo(toque, cajaVertical, videoVertical)).toEqual(
      pantallaAVideo(toque, cajaVertical, videoVertical),
    )
  })

  it('lleva al borde más cercano un arrastre que sale de la imagen', () => {
    expect(
      limitarAVideo({ xPantallaPx: -50, yPantallaPx: 900 }, cajaVertical, videoVertical),
    ).toEqual({ xPx: 0, yPx: 1920 })
  })

  it('devuelve null si faltan dimensiones', () => {
    expect(
      limitarAVideo({ xPantallaPx: 0, yPantallaPx: 0 }, cajaVertical, { anchoPx: 0, altoPx: 0 }),
    ).toBeNull()
  })
})

describe('redondearAPixel', () => {
  it('lleva el punto al píxel entero más cercano', () => {
    expect(redondearAPixel({ xPx: 233.28, yPx: 414.72 }, videoVertical)).toEqual({
      xPx: 233,
      yPx: 415,
    })
  })

  it('mantiene el punto dentro de los píxeles del video', () => {
    expect(redondearAPixel({ xPx: 1080, yPx: 1919.8 }, videoVertical)).toEqual({
      xPx: 1079,
      yPx: 1919,
    })
    expect(redondearAPixel({ xPx: 0.2, yPx: 0 }, videoVertical)).toEqual({ xPx: 0, yPx: 0 })
  })
})

describe('videoAPantalla', () => {
  it('ubica un punto del video sobre la imagen mostrada', () => {
    const punto = videoAPantalla({ xPx: 480, yPx: 270 }, cajaHorizontal, videoHorizontal)
    expect(punto?.xPantallaPx).toBeCloseTo(80, 6)
    expect(punto?.yPantallaPx).toBeCloseTo(205, 6)
  })

  it('recupera el toque original al hacer ida y vuelta', () => {
    const toque = { xPantallaPx: 133.3, yPantallaPx: 287.9 }
    const enVideo = pantallaAVideo(toque, cajaVertical, videoVertical)
    expect(enVideo).not.toBeNull()
    const vuelta = enVideo && videoAPantalla(enVideo, cajaVertical, videoVertical)
    expect(vuelta?.xPantallaPx).toBeCloseTo(toque.xPantallaPx, 6)
    expect(vuelta?.yPantallaPx).toBeCloseTo(toque.yPantallaPx, 6)
  })

  it('devuelve null si faltan dimensiones', () => {
    expect(
      videoAPantalla({ xPx: 10, yPx: 10 }, cajaVertical, { anchoPx: 1080, altoPx: 0 }),
    ).toBeNull()
  })
})
