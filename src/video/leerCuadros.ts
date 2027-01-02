import { agregarCuadroSiEsNuevo, type CuadroLeido } from '../core/cuadrosVideo.ts'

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

  const registrar = (
    metadata: VideoFrameCallbackMetadata,
    presentado?: number,
  ): void => {
    if (presentado !== undefined) presentados.push(presentado)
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
    registrar(primero, primero.presentedFrames)
  }

  let perdidos = 0
  try {
    perdidos = await reproducirYLeer(video, {
      estaCancelada: opciones.estaCancelada,
      registrar: (metadata, presentado) => registrar(metadata, presentado),
      ultimoPresentado: () => presentados[presentados.length - 1],
      ultimoTiempoS: () => cuadros[cuadros.length - 1]?.tiempoS,
    })
  } catch (error) {
    video.muted = silencioPrevio
    video.playbackRate = velocidadPrevia
    throw error
  }

  video.pause()
  video.muted = silencioPrevio
  video.playbackRate = velocidadPrevia

  return {
    cuadros,
    perdidos,
    cancelada: opciones.estaCancelada(),
    primerCuadroConfirmado: primero !== null,
  }
}

function esperarSiguienteCuadro(
  video: HTMLVideoElement,
): Promise<VideoFrameCallbackMetadata | null> {
  return new Promise((resolve, reject) => {
    let callbackId = 0
    const limpiar = (): void => {
      if (callbackId !== 0) {
        video.cancelVideoFrameCallback(callbackId)
        callbackId = 0
      }
      video.removeEventListener('ended', alFin)
      video.removeEventListener('error', alFallar)
    }
    const alFin = (): void => {
      limpiar()
      resolve(null)
    }
    const alFallar = (): void => {
      limpiar()
      reject(new Error('El video falló durante la lectura de cuadros.'))
    }
    callbackId = video.requestVideoFrameCallback((_ahora, metadata) => {
      limpiar()
      resolve(metadata)
    })
    video.addEventListener('ended', alFin)
    video.addEventListener('error', alFallar)
  })
}

/** Busca un cuadro cuyo tiempo esté estrictamente entre dos ya leídos. */
async function buscarCuadroEntre(
  video: HTMLVideoElement,
  desdeS: number,
  hastaS: number,
): Promise<VideoFrameCallbackMetadata | null> {
  const candidatos = [
    (desdeS + hastaS) / 2,
    Math.min(hastaS - 0.001, desdeS + 0.002),
    Math.max(desdeS + 0.001, hastaS - 0.002),
  ]
  for (const destinoS of candidatos) {
    if (!(destinoS > desdeS && destinoS < hastaS)) continue
    const hallado = await saltarYLeerCuadro(video, destinoS)
    if (
      hallado &&
      hallado.mediaTime > desdeS + 0.0005 &&
      hallado.mediaTime < hastaS - 0.0005
    ) {
      return hallado
    }
  }
  return null
}

async function reproducirYLeer(
  video: HTMLVideoElement,
  ctx: {
    estaCancelada: () => boolean
    registrar: (metadata: VideoFrameCallbackMetadata, presentado?: number) => void
    ultimoPresentado: () => number | undefined
    ultimoTiempoS: () => number | undefined
  },
): Promise<number> {
  let perdidos = 0
  await video.play()

  while (!ctx.estaCancelada() && !video.ended) {
    const metadata = await esperarSiguienteCuadro(video)
    if (!metadata || ctx.estaCancelada()) return perdidos

    const anterior = ctx.ultimoPresentado()
    const tiempoAnteriorS = ctx.ultimoTiempoS()
    if (
      anterior !== undefined &&
      tiempoAnteriorS !== undefined &&
      metadata.presentedFrames > anterior + 1
    ) {
      video.pause()
      let desdeS = tiempoAnteriorS
      const faltan = metadata.presentedFrames - anterior - 1
      let hallados = 0
      for (let i = 0; i < faltan; i += 1) {
        const recuperado = await buscarCuadroEntre(video, desdeS, metadata.mediaTime)
        if (!recuperado) break
        ctx.registrar(recuperado)
        hallados += 1
        desdeS = recuperado.mediaTime
      }
      perdidos += faltan - hallados
      const otraVez = await saltarYLeerCuadro(video, metadata.mediaTime)
      // El salto cambia presentedFrames; se toma el del cuadro vuelto a mostrar.
      ctx.registrar(otraVez ?? metadata, (otraVez ?? metadata).presentedFrames)
      if (!video.ended && !ctx.estaCancelada()) {
        await video.play()
      }
      continue
    }

    ctx.registrar(metadata, metadata.presentedFrames)
  }
  return perdidos
}
