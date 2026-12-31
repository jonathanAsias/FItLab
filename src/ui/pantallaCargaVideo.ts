import { contarCuadrosPerdidos, type CuadroLeido } from '../core/cuadrosVideo.ts'
import { esArchivoVideo } from '../video/esArchivoVideo.ts'
import { crearFuenteArchivo } from '../video/fuenteArchivo.ts'
import { leerTodosLosCuadros } from '../video/leerCuadros.ts'

function formatearTiempoS(tiempoS: number): string {
  return tiempoS.toFixed(3)
}

export function montarPantallaCargaVideo(raiz: HTMLElement): void {
  raiz.innerHTML = `
    <h1>FitLab</h1>
    <p class="instruccion">Carga un video lateral de sentadilla.</p>
    <div class="escenario">
      <video class="video" playsinline preload="auto"></video>
      <p class="estado" data-estado>Sin video. Elige un archivo para reproducirlo.</p>
      <p class="depuracion" data-cuadro>Cuadro: no medido</p>
      <p class="depuracion" data-tiempo>Tiempo: no medido</p>
      <p class="depuracion" data-lectura></p>
    </div>
    <div class="acciones">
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

  if (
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
  const fuente = crearFuenteArchivo(videoEl)
  let hayVideo = false
  let leyendo = false
  let lecturaId = 0
  let cuadrosLeidos: CuadroLeido[] = []
  let presentadosEnReproduccion: number[] = []
  let callbackReproduccion = 0

  function mostrarEstado(texto: string): void {
    estadoEl.textContent = texto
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

      const resultado = await leerTodosLosCuadros(videoEl, {
        estaCancelada: () => id !== lecturaId,
        alCuadro: (cuadro, totalHastaAhora) => {
          mostrarCuadro(cuadro)
          textoLectura.textContent = `Leyendo cuadro ${cuadro.numeroCuadro}. Total hasta ahora: ${totalHastaAhora}.`
        },
      })

      if (id !== lecturaId || resultado.cancelada) {
        return
      }

      leyendo = false
      cuadrosLeidos = resultado.cuadros
      videoEl.currentTime = 0
      mostrarCuadro(cuadrosLeidos[0] ?? null)
      mostrarEstado('Video listo. Pulsa Reproducir.')
      if (resultado.perdidos === 0) {
        textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. No se saltó ningún cuadro.`
      } else {
        textoLectura.textContent = `Lectura completa: ${cuadrosLeidos.length} cuadros. Se perdieron ${resultado.perdidos} cuadros.`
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
    cuadrosLeidos = []
    presentadosEnReproduccion = []
    mostrarCuadro(null)
    textoLectura.textContent = ''

    if (!esArchivoVideo(archivo)) {
      hayVideo = false
      fuente.liberar()
      actualizarBoton()
      mostrarEstado('Ese archivo no es un video. Elige un video e inténtalo de nuevo.')
      entradaEl.value = ''
      return
    }

    fuente.cargar(archivo)
    hayVideo = true
    actualizarBoton()
    void leerCuadrosDelVideo(lecturaId)
  })

  botonEl.addEventListener('click', () => {
    if (videoEl.paused) {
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
    if (leyendo) {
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
    detenerSeguimientoReproduccion()
    mostrarEstado('No se pudo abrir el video. Prueba con otro archivo.')
    mostrarCuadro(null)
    textoLectura.textContent = ''
    fuente.liberar()
    actualizarBoton()
  })
}
