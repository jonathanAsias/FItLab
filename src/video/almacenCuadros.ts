import { indiceEnTiempo } from '../core/cuadrosVideo.ts'
import {
  rgbaAGris,
  tamanoDeTrabajo,
  type ImagenGris,
  type RecorrerCuadros,
} from '../vision/rastreoPlantilla.ts'

/** Memoria máxima para guardar cuadros reducidos. Si no caben, se releen del video. */
const LIMITE_BYTES = 160 * 1024 * 1024
const COLA_MAXIMA = 60
const ESPERA_SALTO_MS = 1000
const ESPERA_SIN_CUADROS_MS = 5000
/** Si copiar cuadros ocupa más que esta parte del tiempo, se deja de copiar para no frenar la lectura. */
const CARGA_MAXIMA_CAPTURA = 0.4
const CUADROS_PARA_MEDIR_CARGA = 10

export type AlmacenCuadros = {
  anchoPx: number
  altoPx: number
  /** Guarda el cuadro que el video muestra ahora. */
  guardar: (video: HTMLVideoElement) => void
  primerCuadro: () => ImagenGris | null
  liberar: () => void
  /** Recorre los cuadros desde el índice 1, en orden y sin saltarse ninguno. */
  recorrido: (
    src: string,
    tiemposS: readonly number[],
    estaCancelado: () => boolean,
  ) => RecorrerCuadros
}

type Capturador = (video: HTMLVideoElement) => ImagenGris

function crearCapturador(anchoPx: number, altoPx: number): Capturador {
  const lienzo = document.createElement('canvas')
  lienzo.width = anchoPx
  lienzo.height = altoPx
  const contexto = lienzo.getContext('2d')
  if (!contexto) throw new Error('No se pudo preparar la lectura de imágenes.')
  contexto.imageSmoothingQuality = 'medium'
  return (video) => {
    contexto.drawImage(video, 0, 0, anchoPx, altoPx)
    return rgbaAGris(contexto.getImageData(0, 0, anchoPx, altoPx).data, anchoPx, altoPx)
  }
}

const ceder = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

async function abrirVideoAuxiliar(src: string): Promise<HTMLVideoElement> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  // Debe estar en la página para que el navegador avise de cada cuadro.
  video.style.cssText =
    'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1'
  video.setAttribute('aria-hidden', 'true')
  document.body.append(video)
  try {
    await new Promise<void>((resolve, reject) => {
      video.addEventListener('loadeddata', () => resolve(), { once: true })
      video.addEventListener('error', () => reject(new Error('No se pudo releer el video.')), {
        once: true,
      })
      video.src = src
    })
  } catch (error) {
    cerrarVideoAuxiliar(video)
    throw error
  }
  return video
}

function cerrarVideoAuxiliar(video: HTMLVideoElement | null): void {
  if (!video) return
  video.pause()
  video.removeAttribute('src')
  video.load()
  video.remove()
}

/** Salta a un cuadro concreto. Devuelve null si el navegador muestra otro. */
async function leerCuadroExacto(
  video: HTMLVideoElement,
  tiemposS: readonly number[],
  indice: number,
  capturar: Capturador,
): Promise<ImagenGris | null> {
  const tiempoS = tiemposS[indice]!
  const siguienteS = tiemposS[indice + 1] ?? tiempoS + 0.01
  const destinoS = tiempoS + Math.min(0.002, (siguienteS - tiempoS) / 2)

  const presentado = await new Promise<number | null>((resolve) => {
    const id = video.requestVideoFrameCallback((_ahora, metadata) => {
      clearTimeout(temporizador)
      resolve(metadata.mediaTime)
    })
    const temporizador = setTimeout(() => {
      video.cancelVideoFrameCallback(id)
      resolve(null)
    }, ESPERA_SALTO_MS)
    video.currentTime = destinoS
  })
  if (presentado === null || Math.abs(presentado - tiempoS) > 0.001) return null
  return capturar(video)
}

async function recorrerReleyendo(
  src: string,
  tiemposS: readonly number[],
  capturar: Capturador,
  entregar: (indice: number, imagen: ImagenGris | null) => void,
  estaCancelado: () => boolean,
): Promise<void> {
  let lector: HTMLVideoElement | null = null
  let relleno: HTMLVideoElement | null = null
  let siguiente = 1

  const rellenarHasta = async (limite: number): Promise<void> => {
    while (siguiente < limite && !estaCancelado()) {
      relleno ??= await abrirVideoAuxiliar(src)
      const imagen = await leerCuadroExacto(relleno, tiemposS, siguiente, capturar)
      entregar(siguiente, imagen)
      siguiente += 1
    }
  }

  try {
    const video = await abrirVideoAuxiliar(src)
    lector = video
    const cola: { indice: number; imagen: ImagenGris }[] = []
    let ultimoCapturado = 0
    let ultimoAviso = performance.now()
    let terminado = false

    const alCuadro = (_ahora: number, metadata: VideoFrameCallbackMetadata): void => {
      if (terminado) return
      ultimoAviso = performance.now()
      const indice = indiceEnTiempo(tiemposS, metadata.mediaTime)
      if (indice > ultimoCapturado && Math.abs(tiemposS[indice]! - metadata.mediaTime) <= 0.001) {
        cola.push({ indice, imagen: capturar(video) })
        ultimoCapturado = indice
      }
      if (cola.length >= COLA_MAXIMA) video.pause()
      video.requestVideoFrameCallback(alCuadro)
    }
    video.addEventListener('ended', () => {
      terminado = true
    })
    video.requestVideoFrameCallback(alCuadro)
    video.playbackRate = 0.5
    await video.play()

    let ultimoRespiro = performance.now()
    while (!estaCancelado()) {
      const item = cola.shift()
      if (item) {
        await rellenarHasta(item.indice)
        entregar(item.indice, item.imagen)
        siguiente = item.indice + 1
        if (video.paused && !terminado && cola.length < COLA_MAXIMA / 2) {
          ultimoAviso = performance.now()
          await video.play()
        }
        if (performance.now() - ultimoRespiro > 30) {
          await ceder()
          ultimoRespiro = performance.now()
        }
        continue
      }
      if (terminado || siguiente >= tiemposS.length) break
      if (performance.now() - ultimoAviso > ESPERA_SIN_CUADROS_MS) break
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    terminado = true
    video.pause()
    await rellenarHasta(tiemposS.length)
  } finally {
    cerrarVideoAuxiliar(lector)
    cerrarVideoAuxiliar(relleno)
  }
}

export function crearAlmacenCuadros(
  anchoVideoPx: number,
  altoVideoPx: number,
  limiteBytes = LIMITE_BYTES,
): AlmacenCuadros {
  const { anchoPx, altoPx } = tamanoDeTrabajo(anchoVideoPx, altoVideoPx)
  const capturar = crearCapturador(anchoPx, altoPx)
  const maximoCuadros = Math.floor(limiteBytes / (anchoPx * altoPx))
  let guardados: ImagenGris[] | null = []
  let primero: ImagenGris | null = null
  let inicioMs = 0
  let costoMs = 0

  return {
    anchoPx,
    altoPx,
    guardar: (video) => {
      if (!primero) {
        primero = capturar(video)
        guardados?.push(primero)
        return
      }
      if (!guardados) return
      const antes = performance.now()
      if (guardados.length === 1) inicioMs = antes
      const transcurridoMs = antes - inicioMs
      const demasiadoLento =
        guardados.length > CUADROS_PARA_MEDIR_CARGA &&
        costoMs > transcurridoMs * CARGA_MAXIMA_CAPTURA
      if (guardados.length >= maximoCuadros || demasiadoLento) {
        guardados = null
        return
      }
      guardados.push(capturar(video))
      costoMs += performance.now() - antes
    },
    primerCuadro: () => primero,
    liberar: () => {
      guardados = null
      primero = null
    },
    recorrido: (src, tiemposS, estaCancelado) => async (entregar) => {
      const enMemoria = guardados
      if (!enMemoria || enMemoria.length !== tiemposS.length) {
        // Guarda lo releído, si cabe, para que otro rastreo sea inmediato.
        let copia: ImagenGris[] | null =
          primero && tiemposS.length <= maximoCuadros ? [primero] : null
        await recorrerReleyendo(
          src,
          tiemposS,
          capturar,
          (indice, imagen) => {
            if (imagen) copia?.push(imagen)
            else copia = null
            entregar(indice, imagen)
          },
          estaCancelado,
        )
        if (copia && primero && copia.length === tiemposS.length) guardados = copia
        return
      }
      let ultimoRespiro = performance.now()
      for (let i = 1; i < enMemoria.length && !estaCancelado(); i += 1) {
        entregar(i, enMemoria[i]!)
        if (performance.now() - ultimoRespiro > 30) {
          await ceder()
          ultimoRespiro = performance.now()
        }
      }
    },
  }
}
