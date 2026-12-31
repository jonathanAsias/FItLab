import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leerTodosLosCuadros } from './leerCuadros'

type CallbackCuadro = (ahora: number, metadata: VideoFrameCallbackMetadata) => void

/**
 * Imita a Chrome: el cuadro inicial ya está en pantalla al cargar, así que
 * reproducir empieza a avisar desde el segundo. Solo un salto avisa del primero.
 */
class VideoFalso extends EventTarget {
  readyState = 4
  muted = false
  playbackRate = 1
  paused = true
  ended = false
  cuadroVisible = 0
  private tiempo = 0
  private presentados = 0
  private siguienteId = 1
  private callbacks = new Map<number, CallbackCuadro>()
  private readonly tiemposS: number[]
  private readonly avisaEnSalto: (destinoS: number, origenS: number) => boolean

  constructor(
    tiemposS: number[],
    avisaEnSalto: (destinoS: number, origenS: number) => boolean = () => true,
  ) {
    super()
    this.tiemposS = tiemposS
    this.avisaEnSalto = avisaEnSalto
  }

  get duration(): number {
    return (this.tiemposS[this.tiemposS.length - 1] ?? 0) + 0.03
  }

  get currentTime(): number {
    return this.tiempo
  }

  set currentTime(destinoS: number) {
    const origenS = this.tiempo
    this.tiempo = destinoS
    this.ended = false
    this.cuadroVisible = 0
    this.tiemposS.forEach((t, i) => {
      if (t <= destinoS) this.cuadroVisible = i
    })
    queueMicrotask(() => {
      this.dispatchEvent(new Event('seeked'))
      if (this.avisaEnSalto(destinoS, origenS)) this.presentar()
    })
  }

  requestVideoFrameCallback(callback: CallbackCuadro): number {
    const id = this.siguienteId++
    this.callbacks.set(id, callback)
    return id
  }

  cancelVideoFrameCallback(id: number): void {
    this.callbacks.delete(id)
  }

  async play(): Promise<void> {
    this.paused = false
    queueMicrotask(() => {
      for (let i = this.cuadroVisible + 1; i < this.tiemposS.length; i += 1) {
        this.cuadroVisible = i
        this.tiempo = this.tiemposS[i] ?? 0
        this.presentar()
      }
      this.ended = true
      this.paused = true
      this.dispatchEvent(new Event('ended'))
    })
  }

  pause(): void {
    this.paused = true
  }

  private presentar(): void {
    this.presentados += 1
    const pendientes = [...this.callbacks.values()]
    this.callbacks.clear()
    const metadata = {
      mediaTime: this.tiemposS[this.cuadroVisible] ?? 0,
      presentedFrames: this.presentados,
    } as VideoFrameCallbackMetadata
    for (const callback of pendientes) callback(0, metadata)
  }
}

function leer(video: VideoFalso, alPrimerCuadro?: () => void) {
  return leerTodosLosCuadros(video as unknown as HTMLVideoElement, {
    estaCancelada: () => false,
    alCuadro: () => {},
    alPrimerCuadro,
  })
}

beforeEach(() => {
  vi.stubGlobal('HTMLMediaElement', { HAVE_CURRENT_DATA: 2 })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('leerTodosLosCuadros', () => {
  it('incluye el cuadro de 0 s como Cuadro 1 y lee los 260 cuadros', async () => {
    const tiemposS = Array.from({ length: 260 }, (_, i) => (i * 608) / 19200)
    const resultado = await leer(new VideoFalso(tiemposS))

    expect(resultado.cuadros).toHaveLength(260)
    expect(resultado.cuadros[0]).toEqual({ numeroCuadro: 1, tiempoS: 0 })
    expect(resultado.cuadros.map((c) => c.tiempoS)).toEqual(tiemposS)
    expect(resultado.perdidos).toBe(0)
    expect(resultado.primerCuadroConfirmado).toBe(true)
  })

  it('conserva el tiempo real del primer cuadro aunque no sea 0', async () => {
    const resultado = await leer(new VideoFalso([0.08, 0.12, 0.17]))
    expect(resultado.cuadros.map((c) => c.tiempoS)).toEqual([0.08, 0.12, 0.17])
  })

  it('avisa del primer cuadro una sola vez, mientras está en pantalla', async () => {
    const video = new VideoFalso([0, 0.03, 0.06])
    const vistos: number[] = []
    await leer(video, () => vistos.push(video.cuadroVisible))
    expect(vistos).toEqual([0])
  })

  it('reintenta si un salto al mismo punto no avisa del primer cuadro', async () => {
    vi.useFakeTimers()
    const video = new VideoFalso([0, 0.5, 1], (destino, origen) => destino !== origen)
    const lectura = leer(video)
    await vi.runAllTimersAsync()
    const resultado = await lectura
    expect(resultado.cuadros.map((c) => c.tiempoS)).toEqual([0, 0.5, 1])
    expect(resultado.primerCuadroConfirmado).toBe(true)
  })

  it('no inventa el cuadro de 0 s si el navegador no lo informa', async () => {
    vi.useFakeTimers()
    const lectura = leer(new VideoFalso([0, 0.5, 1], () => false))
    await vi.runAllTimersAsync()
    const resultado = await lectura
    expect(resultado.cuadros.map((c) => c.tiempoS)).toEqual([0.5, 1])
    expect(resultado.primerCuadroConfirmado).toBe(false)
  })
})
