import {
  agregarCuadroSiEsNuevo,
  contarCuadrosPerdidos,
  type CuadroLeido,
} from '../core/cuadrosVideo.ts'

export type ResultadoLecturaCuadros = {
  cuadros: CuadroLeido[]
  perdidos: number
  cancelada: boolean
  /** Falso si el navegador no informó el tiempo del cuadro inicial antes de reproducir. */
  primerCuadroConfirmado: boolean
}

const ESPERA_PRIMER_CUADRO_MS = 1000
const SALTO_REINTENTO_S = 0.5

function esperarEvento(
  video: HTMLVideoElement,
  evento: 'loadeddata' | 'seeked' | 'ended',
): Promise<void> {
  return new Promise((resolve, reject) => {
    const alEvento = (): void => {
      limpiar()
      resolve()
    }
    const alFallar = (): void => {
      limpiar()
      reject(new Error('El video falló durante la lectura de cuadros.'))
    }
    const limpiar = (): void => {
      video.removeEventListener(evento, alEvento)
      video.removeEventListener('error', alFallar)
    }
    video.addEventListener(evento, alEvento)
    video.addEventListener('error', alFallar)
  })
}

/** Salta a un tiempo y devuelve el cuadro presentado, o null si el navegador no avisa. */
async function saltarYLeerCuadro(
  video: HTMLVideoElement,
  destinoS: number,
): Promise<VideoFrameCallbackMetadata | null> {
  let callbackId = 0
  const presentado = new Promise<VideoFrameCallbackMetadata>((resolve) => {
    callbackId = video.requestVideoFrameCallback((_ahora, metadata) => resolve(metadata))
  })
  let temporizador: ReturnType<typeof setTimeout> | undefined

  try {
    const seeked = esperarEvento(video, 'seeked')
    video.currentTime = destinoS
    await seeked
    return await Promise.race([
      presentado,
      new Promise<null>((resolve) => {
        temporizador = setTimeout(() => resolve(null), ESPERA_PRIMER_CUADRO_MS)
      }),
    ])
  } finally {
    clearTimeout(temporizador)
    video.cancelVideoFrameCallback(callbackId)
  }
}

/**
 * Al reproducir, el navegador suele avisar desde el segundo cuadro porque el
 * primero ya estaba en pantalla. Por eso se pide con un salto al inicio.
 */
async function leerPrimerCuadro(
  video: HTMLVideoElement,
): Promise<VideoFrameCallbackMetadata | null> {
  const primero = await saltarYLeerCuadro(video, 0)
  if (primero) {
    return primero
  }

  const saltoS = Number.isFinite(video.duration)
    ? Math.min(SALTO_REINTENTO_S, video.duration / 2)
    : SALTO_REINTENTO_S
  await saltarYLeerCuadro(video, saltoS)
  return saltarYLeerCuadro(video, 0)
}

export async function leerTodosLosCuadros(
  video: HTMLVideoElement,
  opciones: {
    estaCancelada: () => boolean
    alCuadro: (cuadro: CuadroLeido, totalHastaAhora: number) => void
    /** Se llama mientras el Cuadro 1 está en pantalla. */
    alPrimerCuadro?: (cuadro: CuadroLeido) => void
  },
): Promise<ResultadoLecturaCuadros> {
  const silencioPrevio = video.muted
  const velocidadPrevia = video.playbackRate
  video.pause()
  video.muted = true
  video.playbackRate = 0.5

  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    await esperarEvento(video, 'loadeddata')
  }

  let cuadros: CuadroLeido[] = []
  const presentados: number[] = []

  const registrar = (metadata: VideoFrameCallbackMetadata): void => {
    presentados.push(metadata.presentedFrames)
    const anteriores = cuadros.length
    cuadros = agregarCuadroSiEsNuevo(cuadros, metadata.mediaTime)
    if (cuadros.length > anteriores) {
      const actual = cuadros[cuadros.length - 1]
      if (actual) {
        if (anteriores === 0) {
          opciones.alPrimerCuadro?.(actual)
        }
        opciones.alCuadro(actual, cuadros.length)
      }
    }
  }

  const primero = await leerPrimerCuadro(video)
  if (opciones.estaCancelada()) {
    video.muted = silencioPrevio
    video.playbackRate = velocidadPrevia
    return { cuadros, perdidos: 0, cancelada: true, primerCuadroConfirmado: false }
  }
  if (primero) {
    registrar(primero)
  }

  await new Promise<void>((resolve, reject) => {
    let callbackId = 0

    const terminar = (): void => {
      if (callbackId !== 0) {
        video.cancelVideoFrameCallback(callbackId)
        callbackId = 0
      }
      video.pause()
      video.muted = silencioPrevio
      video.playbackRate = velocidadPrevia
      resolve()
    }

    const alCuadro = (
      _ahora: number,
      metadata: VideoFrameCallbackMetadata,
    ): void => {
      if (opciones.estaCancelada()) {
        terminar()
        return
      }

      registrar(metadata)

      if (video.ended || opciones.estaCancelada()) {
        terminar()
        return
      }

      callbackId = video.requestVideoFrameCallback(alCuadro)
    }

    video.addEventListener(
      'ended',
      () => {
        terminar()
      },
      { once: true },
    )
    video.addEventListener(
      'error',
      () => {
        video.muted = silencioPrevio
        video.playbackRate = velocidadPrevia
        reject(new Error('El video falló durante la lectura de cuadros.'))
      },
      { once: true },
    )

    callbackId = video.requestVideoFrameCallback(alCuadro)
    void video.play().catch((error: unknown) => {
      video.muted = silencioPrevio
      video.playbackRate = velocidadPrevia
      reject(error instanceof Error ? error : new Error('No se pudo leer el video.'))
    })
  })

  return {
    cuadros,
    perdidos: contarCuadrosPerdidos(presentados),
    cancelada: opciones.estaCancelada(),
    primerCuadroConfirmado: primero !== null,
  }
}
