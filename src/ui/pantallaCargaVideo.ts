import type { PuntoVideo } from '../core/coordenadasVideo.ts'
import {
  contarCuadrosPerdidos,
  crearMarcaInicial,
  type CuadroLeido,
  type MarcaInicial,
} from '../core/cuadrosVideo.ts'
import { copiarCuadroActual, volverAlInicio } from '../video/capturarPrimerCuadro.ts'
import { esArchivoVideo } from '../video/esArchivoVideo.ts'
import { crearFuenteArchivo } from '../video/fuenteArchivo.ts'
import { leerTodosLosCuadros } from '../video/leerCuadros.ts'
import { crearMarcadorCentro } from './marcadorCentro.ts'

const MENSAJE_MARCAR =
  'Toca el centro del disco. Mantén y arrastra para ajustar con la lupa.'

function formatearTiempoS(tiempoS: number): string {
  return tiempoS.toFixed(3)
}

export function montarPantallaCargaVideo(raiz: HTMLElement): void {
  raiz.innerHTML = `
    <h1>FitLab</h1>
    <p class="instruccion">Carga un video lateral de sentadilla.</p>
    <div class="escenario">
      <div class="visor">
        <video class="video" playsinline preload="auto"></video>
      </div>
      <p class="estado" data-estado aria-live="polite">Sin video. Elige un archivo para reproducirlo.</p>
      <div class="grupo-depuracion">
        <p class="depuracion depuracion--ancha" data-marca hidden></p>
        <p class="depuracion" data-cuadro>Cuadro: no medido</p>
        <p class="depuracion" data-tiempo>Tiempo: no medido</p>
        <p class="depuracion depuracion--ancha" data-lectura></p>
      </div>
    </div>
    <div class="acciones">
      <button class="boton boton--ancho" type="button" data-remarcar hidden>Volver a marcar</button>
      <label class="boton">
        Cargar video
        <input class="entrada-archivo" type="file" accept="video/*" />
      </label>
      <button class="boton" type="button" data-reproducir disabled>Reproducir</button>
    </div>
  `

  const video = raiz.querySelector('video')
  const estado = raiz.querySelector('[data-estado]')
  const entrada = raiz.querySelector('.entrada-archivo')
  const botonReproducir = raiz.querySelector('[data-reproducir]')
  const cuadroEl = raiz.querySelector('[data-cuadro]')
  const tiempoEl = raiz.querySelector('[data-tiempo]')
  const lecturaEl = raiz.querySelector('[data-lectura]')
  const instruccion = raiz.querySelector('.instruccion')
  const visor = raiz.querySelector('.visor')
  const marcaEl = raiz.querySelector('[data-marca]')
  const botonRemarcar = raiz.querySelector('[data-remarcar]')

  if (
    !(instruccion instanceof HTMLElement) ||
    !(visor instanceof HTMLElement) ||
    !(marcaEl instanceof HTMLElement) ||
    !(botonRemarcar instanceof HTMLButtonElement) ||
    !(video instanceof HTMLVideoElement) ||
    !(estado instanceof HTMLElement) ||
    !(entrada instanceof HTMLInputElement) ||
    !(botonReproducir instanceof HTMLButtonElement) ||
    !(cuadroEl instanceof HTMLElement) ||
    !(tiempoEl instanceof HTMLElement) ||
    !(lecturaEl instanceof HTMLElement)
  ) {
    return
  }

  const videoEl = video
  const estadoEl = estado
  const entradaEl = entrada
  const botonEl = botonReproducir
  const textoCuadro = cuadroEl
  const textoTiempo = tiempoEl
  const textoLectura = lecturaEl
  const instruccionEl = instruccion
  const textoMarca = marcaEl
  const remarcarEl = botonRemarcar
  const fuente = crearFuenteArchivo(videoEl)
  let hayVideo = false
  let leyendo = false
  let lecturaId = 0
  let cuadrosLeidos: CuadroLeido[] = []
  let presentadosEnReproduccion: number[] = []
  let callbackReproduccion = 0

  let enPrimerCuadro = false
  let marcaInicial: MarcaInicial | null = null

  const marcador = crearMarcadorCentro(visor, {
    alMover: (punto) => {
      mostrarEstado(MENSAJE_MARCAR)
      mostrarMarca(punto)
    },
    alMarcar: (punto) => {
      marcaInicial = crearMarcaInicial(cuadrosLeidos, punto)
      mostrarEstado(
        marcaInicial
          ? `Centro marcado en el cuadro ${marcaInicial.numeroCuadro}. Revisa la lupa o repite.`
          : 'No se pudo guardar la marca. Carga el video otra vez.',
      )
      mostrarMarca(marcaInicial)
      actualizarRemarcar()
    },
    alTocarFuera: () => {
      mostrarEstado('Ese toque quedó fuera de la imagen. Toca el centro del disco.')
    },
  })

  function mostrarEstado(texto: string): void {
    if (estadoEl.textContent !== texto) {
      estadoEl.textContent = texto
    }
  }

  function mostrarMarca(punto: PuntoVideo | null): void {
    const tamano = marcador.obtenerTamano()
    if (!tamano) {
      textoMarca.hidden = true
      textoMarca.textContent = ''
      return
    }
    const origen = `(video ${tamano.anchoPx} × ${tamano.altoPx} px)`
    textoMarca.hidden = false
    textoMarca.textContent = punto
      ? `Centro: x ${punto.xPx}, y ${punto.yPx} px ${origen}`
      : `Centro: sin marcar ${origen}`
  }

  function actualizarRemarcar(): void {
    const hayMarca = marcador.obtenerPunto() !== null
    remarcarEl.hidden = marcador.obtenerTamano() === null
    remarcarEl.disabled = enPrimerCuadro && !hayMarca
    remarcarEl.textContent = hayMarca || enPrimerCuadro ? 'Volver a marcar' : 'Marcar centro'
  }

  function descartarMarca(): void {
    marcador.limpiar()
    marcaInicial = null
    enPrimerCuadro = false
    mostrarMarca(null)
    actualizarRemarcar()
  }

  function cuadroEnTiempo(tiempoS: number): CuadroLeido | null {
    let encontrado: CuadroLeido | null = null
    for (const cuadro of cuadrosLeidos) {
      if (cuadro.tiempoS <= tiempoS + 0.0005) {
        encontrado = cuadro
      } else {
        break
      }
    }
    return encontrado
  }

  function mostrarCuadro(cuadro: CuadroLeido | null): void {
    if (!cuadro) {
      textoCuadro.textContent = 'Cuadro: no medido'
      textoTiempo.textContent = 'Tiempo: no medido'
      return
    }

    textoCuadro.textContent = `Cuadro: ${cuadro.numeroCuadro}`
    textoTiempo.textContent = `Tiempo: ${formatearTiempoS(cuadro.tiempoS)} s`
  }

  function actualizarBoton(): void {
    if (!hayVideo) {
      botonEl.disabled = true
      botonEl.textContent = 'Reproducir'
      return
    }

    botonEl.disabled = false
    botonEl.textContent = videoEl.paused ? 'Reproducir' : 'Pausar'
  }

  function detenerSeguimientoReproduccion(): void {
    if (callbackReproduccion !== 0) {
      videoEl.cancelVideoFrameCallback(callbackReproduccion)
      callbackReproduccion = 0
    }
  }

  function seguirReproduccion(): void {
    detenerSeguimientoReproduccion()

    const alCuadro = (_ahora: number, metadata: VideoFrameCallbackMetadata): void => {
      presentadosEnReproduccion.push(metadata.presentedFrames)
      mostrarCuadro(cuadroEnTiempo(metadata.mediaTime))

      if (!videoEl.paused && !videoEl.ended) {
        callbackReproduccion = videoEl.requestVideoFrameCallback(alCuadro)
      }
    }

    callbackReproduccion = videoEl.requestVideoFrameCallback(alCuadro)
  }

  async function esperarDatos(): Promise<void> {
    if (videoEl.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      return
    }

    await new Promise<void>((resolve, reject) => {
      const alCargar = (): void => {
        limpiar()
        resolve()
      }
      const alFallar = (): void => {
        limpiar()
        reject(new Error('No se pudieron leer los datos del video.'))
      }
      const limpiar = (): void => {
        videoEl.removeEventListener('loadeddata', alCargar)
        videoEl.removeEventListener('error', alFallar)
      }
      videoEl.addEventListener('loadeddata', alCargar)
      videoEl.addEventListener('error', alFallar)
    })
  }

  async function leerCuadrosDelVideo(id: number): Promise<void> {
    leyendo = true
    mostrarEstado('Leyendo todos los cuadros con su tiempo real.')
    textoLectura.textContent = 'Lectura en curso.'
    botonEl.disabled = true

    try {
      await esperarDatos()
      if (id !== lecturaId) {
        return
      }

      if (typeof videoEl.requestVideoFrameCallback !== 'function') {
        mostrarEstado('Este navegador no puede leer el tiempo de cada cuadro.')
        textoLectura.textContent = 'Cuadros: no medido'
        actualizarBoton()
        return
      }

      let primerCuadro: HTMLCanvasElement | null = null
      const resultado = await leerTodosLosCuadros(videoEl, {
        estaCancelada: () => id !== lecturaId,
        alPrimerCuadro: () => {
          try {
            primerCuadro = copiarCuadroActual(videoEl)
          } catch {
            primerCuadro = null
          }
        },
        alCuadro: (cuadro, totalHastaAhora) => {
          mostrarCuadro(cuadro)
          textoLectura.textContent = `Leyendo cuadro ${cuadro.numeroCuadro}. Total hasta ahora: ${totalHastaAhora}.`
        },
      })

      if (id !== lecturaId || resultado.cancelada) {
        return
      }

      await volverAlInicio(videoEl)
      if (id !== lecturaId) {
        return
      }

      leyendo = false
      cuadrosLeidos = resultado.cuadros
      mostrarCuadro(cuadrosLeidos[0] ?? null)
      if (primerCuadro) {
        enPrimerCuadro = true
        marcador.iniciar(primerCuadro)
        mostrarEstado(MENSAJE_MARCAR)
        mostrarMarca(null)
        actualizarRemarcar()
      } else {
        mostrarEstado('No se pudo mostrar el primer cuadro para marcar. Carga el video otra vez.')
      }
      if (resultado.perdidos === 0) {
        textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. No se saltó ningún cuadro.`
      } else {
        textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. Se perdieron ${resultado.perdidos} cuadros.`
      }
      if (!resultado.primerCuadroConfirmado) {
        textoLectura.textContent += ' No se confirmó el cuadro inicial.'
      }
      actualizarBoton()
    } catch {
      if (id !== lecturaId) {
        return
      }
      leyendo = false
      mostrarEstado('No se pudieron leer los cuadros. Prueba con otro archivo.')
      textoLectura.textContent = 'Cuadros: no medido'
      hayVideo = false
      actualizarBoton()
    }
  }

  entradaEl.addEventListener('change', () => {
    const archivo = entradaEl.files?.[0]
    if (!archivo) {
      return
    }

    lecturaId += 1
    detenerSeguimientoReproduccion()
    descartarMarca()
    cuadrosLeidos = []
    presentadosEnReproduccion = []
    mostrarCuadro(null)
    textoLectura.textContent = ''

    if (!esArchivoVideo(archivo)) {
      hayVideo = false
      leyendo = false
      instruccionEl.hidden = false
      fuente.liberar()
      actualizarBoton()
      mostrarEstado('Ese archivo no es un video. Elige un video e inténtalo de nuevo.')
      entradaEl.value = ''
      return
    }

    fuente.cargar(archivo)
    hayVideo = true
    instruccionEl.hidden = true
    actualizarBoton()
    void leerCuadrosDelVideo(lecturaId)
  })

  remarcarEl.addEventListener('click', () => {
    detenerSeguimientoReproduccion()
    videoEl.pause()
    videoEl.currentTime = 0
    enPrimerCuadro = true
    marcador.volverAMarcar()
    marcaInicial = null
    mostrarCuadro(cuadrosLeidos[0] ?? null)
    mostrarEstado(MENSAJE_MARCAR)
    mostrarMarca(null)
    actualizarRemarcar()
    actualizarBoton()
  })

  botonEl.addEventListener('click', () => {
    if (videoEl.paused) {
      if (enPrimerCuadro) {
        enPrimerCuadro = false
        marcador.ocultar()
        mostrarMarca(marcaInicial)
        actualizarRemarcar()
      }
      if (videoEl.ended || videoEl.currentTime >= videoEl.duration) {
        videoEl.currentTime = 0
      }
      presentadosEnReproduccion = []
      seguirReproduccion()
      void videoEl.play()
    } else {
      videoEl.pause()
    }
  })

  videoEl.addEventListener('play', () => {
    if (leyendo) {
      return
    }
    mostrarEstado('Reproduciendo.')
    actualizarBoton()
  })

  videoEl.addEventListener('pause', () => {
    if (leyendo || enPrimerCuadro) {
      return
    }
    if (hayVideo && !videoEl.ended) {
      mostrarEstado('En pausa. Pulsa Reproducir para continuar.')
      actualizarBoton()
    }
  })

  videoEl.addEventListener('ended', () => {
    if (leyendo) {
      return
    }
    detenerSeguimientoReproduccion()
    const perdidos = contarCuadrosPerdidos(presentadosEnReproduccion)
    mostrarEstado('El video terminó. Pulsa Reproducir para verlo otra vez.')
    if (perdidos === 0) {
      textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. En la reproducción no se saltó ningún cuadro presentado.`
    } else {
      textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. En la reproducción se saltaron ${perdidos} cuadros.`
    }
    actualizarBoton()
  })

  videoEl.addEventListener('error', () => {
    lecturaId += 1
    hayVideo = false
    instruccionEl.hidden = false
    descartarMarca()
    detenerSeguimientoReproduccion()
    mostrarEstado('No se pudo abrir el video. Prueba con otro archivo.')
    mostrarCuadro(null)
    textoLectura.textContent = ''
    fuente.liberar()
    actualizarBoton()
  })
}
