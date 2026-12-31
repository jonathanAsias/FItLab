import {
  agregarCuadroSiEsNuevo,
  contarCuadrosPerdidos,
  type CuadroLeido,
} from '../core/cuadrosVideo.ts'

export type ResultadoLecturaCuadros = {
  cuadros: CuadroLeido[]
  perdidos: number
  cancelada: boolean
}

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

export async function leerTodosLosCuadros(
  video: HTMLVideoElement,
  opciones: {
    estaCancelada: () => boolean
    alCuadro: (cuadro: CuadroLeido, totalHastaAhora: number) => void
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

  if (video.currentTime !== 0) {
    const seeked = esperarEvento(video, 'seeked')
    video.currentTime = 0
    await seeked
  }

  let cuadros: CuadroLeido[] = []
  const presentados: number[] = []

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

      presentados.push(metadata.presentedFrames)
      const anteriores = cuadros.length
      cuadros = agregarCuadroSiEsNuevo(cuadros, metadata.mediaTime)
      if (cuadros.length > anteriores) {
        const actual = cuadros[cuadros.length - 1]
        if (actual) {
          opciones.alCuadro(actual, cuadros.length)
        }
      }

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
  }
}
