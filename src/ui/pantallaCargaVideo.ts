import { esArchivoVideo } from '../video/esArchivoVideo.ts'
import { crearFuenteArchivo } from '../video/fuenteArchivo.ts'

export function montarPantallaCargaVideo(raiz: HTMLElement): void {
  raiz.innerHTML = `
    <h1>FitLab</h1>
    <p class="instruccion">Carga un video lateral de sentadilla.</p>
    <div class="escenario">
      <video class="video" playsinline preload="metadata"></video>
      <p class="estado" data-estado>Sin video. Elige un archivo para reproducirlo.</p>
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

  if (
    !(video instanceof HTMLVideoElement) ||
    !(estado instanceof HTMLElement) ||
    !(entrada instanceof HTMLInputElement) ||
    !(botonReproducir instanceof HTMLButtonElement)
  ) {
    return
  }

  const videoEl = video
  const estadoEl = estado
  const entradaEl = entrada
  const botonEl = botonReproducir
  const fuente = crearFuenteArchivo(videoEl)
  let hayVideo = false

  function mostrarEstado(texto: string): void {
    estadoEl.textContent = texto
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

  entradaEl.addEventListener('change', () => {
    const archivo = entradaEl.files?.[0]
    if (!archivo) {
      return
    }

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
    mostrarEstado('Video listo. Pulsa Reproducir.')
    actualizarBoton()
  })

  botonEl.addEventListener('click', () => {
    if (videoEl.paused) {
      void videoEl.play()
    } else {
      videoEl.pause()
    }
  })

  videoEl.addEventListener('play', () => {
    mostrarEstado('Reproduciendo.')
    actualizarBoton()
  })

  videoEl.addEventListener('pause', () => {
    if (hayVideo) {
      mostrarEstado('En pausa. Pulsa Reproducir para continuar.')
      actualizarBoton()
    }
  })

  videoEl.addEventListener('ended', () => {
    mostrarEstado('El video terminó. Pulsa Reproducir para verlo otra vez.')
    actualizarBoton()
  })

  videoEl.addEventListener('error', () => {
    hayVideo = false
    mostrarEstado('No se pudo abrir el video. Prueba con otro archivo.')
    fuente.liberar()
    actualizarBoton()
  })
}
