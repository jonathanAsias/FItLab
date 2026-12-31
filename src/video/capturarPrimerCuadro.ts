const ESPERA_MAXIMA_CUADRO_MS = 500

function esperarSeek(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const limpiar = (): void => {
      video.removeEventListener('seeked', alTerminar)
      video.removeEventListener('error', alFallar)
    }
    const alTerminar = (): void => {
      limpiar()
      resolve()
    }
    const alFallar = (): void => {
      limpiar()
      reject(new Error('No se pudo volver al primer cuadro.'))
    }
    video.addEventListener('seeked', alTerminar)
    video.addEventListener('error', alFallar)
  })
}

/** Espera a que el navegador presente el cuadro; algunos no avisan si la imagen no cambia. */
function esperarCuadroPresentado(video: HTMLVideoElement): {
  listo: Promise<void>
  cancelar: () => void
} {
  let cancelar = (): void => {}
  const listo = new Promise<void>((resolve) => {
    let callbackId = 0
    const temporizador = window.setTimeout(() => terminar(), ESPERA_MAXIMA_CUADRO_MS)
    const terminar = (): void => {
      cancelar()
      resolve()
    }
    cancelar = () => {
      window.clearTimeout(temporizador)
      if (callbackId !== 0) {
        video.cancelVideoFrameCallback(callbackId)
        callbackId = 0
      }
    }
    if (typeof video.requestVideoFrameCallback === 'function') {
      callbackId = video.requestVideoFrameCallback(() => {
        callbackId = 0
        terminar()
      })
    }
  })
  return { listo, cancelar }
}

/** Vuelve al inicio del video y espera a que se presente ese cuadro. */
export async function volverAlInicio(video: HTMLVideoElement): Promise<void> {
  video.pause()
  const presentado = esperarCuadroPresentado(video)
  const seeked = esperarSeek(video)
  video.currentTime = 0
  try {
    await seeked
  } catch (error) {
    presentado.cancelar()
    throw error
  }
  await presentado.listo
}

/** Copia el cuadro que está en pantalla, en su resolución original. */
export function copiarCuadroActual(video: HTMLVideoElement): HTMLCanvasElement {
  const lienzo = document.createElement('canvas')
  lienzo.width = video.videoWidth
  lienzo.height = video.videoHeight
  const contexto = lienzo.getContext('2d')
  if (!contexto || lienzo.width === 0 || lienzo.height === 0) {
    throw new Error('No se pudo copiar el primer cuadro.')
  }
  contexto.drawImage(video, 0, 0, lienzo.width, lienzo.height)
  return lienzo
}
