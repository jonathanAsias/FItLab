import type { PuntoVideo } from '../core/coordenadasVideo.ts'
import {
  contarCuadrosPerdidos,
  crearMarcaInicial,
  indiceEnTiempo,
  type CuadroLeido,
  type MarcaInicial,
} from '../core/cuadrosVideo.ts'
import { crearAlmacenCuadros, type AlmacenCuadros } from '../video/almacenCuadros.ts'
import { copiarCuadroActual, volverAlInicio } from '../video/capturarPrimerCuadro.ts'
import { esArchivoVideo } from '../video/esArchivoVideo.ts'
import { crearFuenteArchivo } from '../video/fuenteArchivo.ts'
import { leerTodosLosCuadros } from '../video/leerCuadros.ts'
import {
  crearRastreador,
  rastrearSecuencia,
  resumirRastreo,
  type MuestraBarra,
} from '../vision/rastreoPlantilla.ts'
import { crearCapaRastreo } from './capaRastreo.ts'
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
        <p class="resumen-rastreo" data-resumen hidden></p>
        <p class="depuracion depuracion--ancha" data-marca hidden></p>
        <p class="depuracion" data-cuadro>Cuadro: no medido</p>
        <p class="depuracion" data-tiempo>Tiempo: no medido</p>
        <p class="depuracion depuracion--ancha" data-lectura></p>
      </div>
    </div>
    <div class="acciones">
      <button class="boton boton--ancho" type="button" data-trayectoria hidden>Ver trayectoria completa</button>
      <button class="boton" type="button" data-remarcar hidden>Volver a marcar</button>
      <button class="boton" type="button" data-rastrear hidden disabled>Rastrear barra</button>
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
  const botonRastrear = raiz.querySelector('[data-rastrear]')
  const botonTrayectoria = raiz.querySelector('[data-trayectoria]')
  const resumenEl = raiz.querySelector('[data-resumen]')

  if (
    !(botonTrayectoria instanceof HTMLButtonElement) ||
    !(botonRastrear instanceof HTMLButtonElement) ||
    !(resumenEl instanceof HTMLElement) ||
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
  const rastrearEl = botonRastrear
  const trayectoriaEl = botonTrayectoria
  const textoResumen = resumenEl
  const fuente = crearFuenteArchivo(videoEl)
  let hayVideo = false
  let leyendo = false
  let lecturaId = 0
  let cuadrosLeidos: CuadroLeido[] = []
  let presentadosEnReproduccion: number[] = []
  let callbackReproduccion = 0

  let enPrimerCuadro = false
  let marcaInicial: MarcaInicial | null = null
  let almacen: AlmacenCuadros | null = null
  let muestras: MuestraBarra[] | null = null
  let tiemposS: number[] = []
  let rastreando = false
  let rastreoId = 0
  let lecturaIncompleta = false
  let trayectoriaCompleta = false
  let indiceVisible = 0

  const marcador = crearMarcadorCentro(visor, {
    alMover: (punto) => {
      mostrarEstado(MENSAJE_MARCAR)
      mostrarMarca(punto)
    },
    alMarcar: (punto) => {
      marcaInicial = crearMarcaInicial(cuadrosLeidos, punto)
      mostrarEstado(
        marcaInicial
          ? `Centro marcado en el cuadro ${marcaInicial.numeroCuadro}. Pulsa Rastrear barra.`
          : 'No se pudo guardar la marca. Carga el video otra vez.',
      )
      mostrarMarca(marcaInicial)
      actualizarRemarcar()
    },
    alTocarFuera: () => {
      mostrarEstado('Ese toque quedó fuera de la imagen. Toca el centro del disco.')
    },
  })
  const capa = crearCapaRastreo(visor)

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
    rastrearEl.hidden = remarcarEl.hidden
    rastrearEl.disabled = !hayMarca || rastreando || muestras !== null || lecturaIncompleta
    trayectoriaEl.hidden = muestras === null
    trayectoriaEl.textContent = trayectoriaCompleta
      ? 'Ver recorrido hasta aquí'
      : 'Ver trayectoria completa'
  }

  function descartarRastreo(): void {
    rastreoId += 1
    rastreando = false
    muestras = null
    trayectoriaCompleta = false
    indiceVisible = 0
    capa.ocultar()
    textoResumen.hidden = true
    textoResumen.textContent = ''
  }

  function mostrarMuestra(indice: number): void {
    const muestra = muestras?.[indice]
    const tamano = marcador.obtenerTamano()
    if (!muestra || !tamano || !muestras) return
    indiceVisible = indice
    const confianza = `confianza ${muestra.confianza.toFixed(2)}`
    textoMarca.textContent =
      muestra.xPx === null
        ? `Barra: no medido · ${confianza}`
        : `x ${Math.round(muestra.xPx)}, y ${Math.round(muestra.yPx)} px · ${confianza}`
    if (!enPrimerCuadro) {
      capa.mostrar(muestra, tamano, muestras, indice, trayectoriaCompleta)
    }
  }

  function salirTrayectoriaCompleta(): void {
    if (!trayectoriaCompleta) return
    trayectoriaCompleta = false
    actualizarRemarcar()
  }

  function descartarMarca(): void {
    descartarRastreo()
    almacen?.liberar()
    almacen = null
    tiemposS = []
    marcador.limpiar()
    marcaInicial = null
    enPrimerCuadro = false
    mostrarMarca(null)
    actualizarRemarcar()
  }

  function cuadroEnTiempo(tiempoS: number): CuadroLeido | null {
    return cuadrosLeidos[indiceEnTiempo(tiemposS, tiempoS)] ?? null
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

    botonEl.disabled = rastreando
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
      const cuadro = cuadroEnTiempo(metadata.mediaTime)
      mostrarCuadro(cuadro)
      if (cuadro) mostrarMuestra(cuadro.numeroCuadro - 1)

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
      const almacenActual = crearAlmacenCuadros(videoEl.videoWidth, videoEl.videoHeight)
      almacen = almacenActual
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
          almacenActual.guardar(videoEl)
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
      lecturaIncompleta = resultado.perdidos > 0
      cuadrosLeidos = resultado.cuadros
      tiemposS = cuadrosLeidos.map((c) => c.tiempoS)
      mostrarCuadro(cuadrosLeidos[0] ?? null)
      if (lecturaIncompleta) {
        mostrarEstado(
          `No se leyeron todos los cuadros. Faltan ${resultado.perdidos}. El rastreo no puede usar el video completo.`,
        )
      } else if (primerCuadro) {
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
        textoLectura.textContent = `Lectura incompleta: ${cuadrosLeidos.length} cuadros. Faltan ${resultado.perdidos}. El rastreo no usará un video incompleto.`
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
      descartarMarca()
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
    lecturaIncompleta = false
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

  async function rastrearBarra(): Promise<void> {
    const marca = marcaInicial
    const tamano = marcador.obtenerTamano()
    const primero = almacen?.primerCuadro()
    if (!marca || !tamano || !almacen || !primero) return

    const rastreador = crearRastreador(primero, marca, marca.tiempoS, {
      escalaX: tamano.anchoPx / almacen.anchoPx,
      escalaY: tamano.altoPx / almacen.altoPx,
    })
    if (!rastreador) {
      mostrarEstado('Ese punto casi no tiene detalle. Vuelve a marcar el centro del disco.')
      return
    }

    descartarRastreo()
    const id = rastreoId
    const estaCancelado = (): boolean => id !== rastreoId
    rastreando = true
    detenerSeguimientoReproduccion()
    videoEl.pause()
    videoEl.currentTime = 0
    mostrarCuadro(cuadrosLeidos[0] ?? null)
    mostrarEstado('Rastreando la barra en todos los cuadros.')
    textoResumen.hidden = false
    textoResumen.textContent = `Rastreando: 1 de ${tiemposS.length} cuadros.`
    actualizarRemarcar()
    actualizarBoton()

    try {
      const resultado = await rastrearSecuencia(
        rastreador,
        tiemposS,
        almacen.recorrido(videoEl.src, tiemposS, estaCancelado),
        {
          estaCancelado,
          alAvanzar: (hechos, total) => {
            textoResumen.textContent = `Rastreando: ${hechos} de ${total} cuadros.`
          },
        },
      )
      if (estaCancelado() || !resultado) return

      rastreando = false
      muestras = resultado
      const { rastreados, perdidos } = resumirRastreo(resultado)
      textoResumen.textContent = `Cuadros rastreados: ${rastreados} · perdidos: ${perdidos}`
      mostrarEstado(
        perdidos === 0
          ? 'Rastreo listo. Pulsa Reproducir para ver la marca.'
          : 'Se perdió la barra en algunos cuadros. Revisa o vuelve a marcar.',
      )
      mostrarMuestra(0)
    } catch {
      if (estaCancelado()) return
      descartarRastreo()
      mostrarEstado('No se pudo rastrear la barra. Inténtalo de nuevo.')
    }
    actualizarRemarcar()
    actualizarBoton()
  }

  rastrearEl.addEventListener('click', () => {
    void rastrearBarra()
  })

  trayectoriaEl.addEventListener('click', () => {
    if (!muestras) return
    if (trayectoriaCompleta) {
      trayectoriaCompleta = false
      const indice = Math.max(0, indiceEnTiempo(tiemposS, videoEl.currentTime))
      mostrarCuadro(cuadrosLeidos[indice] ?? null)
      mostrarMuestra(indice)
      actualizarRemarcar()
      return
    }

    trayectoriaCompleta = true
    detenerSeguimientoReproduccion()
    videoEl.pause()
    if (enPrimerCuadro) {
      enPrimerCuadro = false
      marcador.ocultar()
    }
    videoEl.currentTime = 0
    mostrarCuadro(cuadrosLeidos[0] ?? null)
    mostrarMuestra(0)
    mostrarEstado('Trayectoria completa. Pulsa Reproducir para seguir el recorrido.')
    actualizarRemarcar()
    actualizarBoton()
  })

  remarcarEl.addEventListener('click', () => {
    descartarRastreo()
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
      salirTrayectoriaCompleta()
      if (enPrimerCuadro) {
        enPrimerCuadro = false
        marcador.ocultar()
        mostrarMarca(marcaInicial)
        actualizarRemarcar()
      }
      if (videoEl.ended || videoEl.currentTime >= videoEl.duration) {
        videoEl.currentTime = 0
      }
      if (muestras) {
        const indice = Math.max(0, indiceEnTiempo(tiemposS, videoEl.currentTime))
        mostrarCuadro(cuadrosLeidos[indice] ?? null)
        mostrarMuestra(indice)
      }
      presentadosEnReproduccion = []
      seguirReproduccion()
      void videoEl.play()
    } else {
      salirTrayectoriaCompleta()
      videoEl.pause()
      mostrarMuestra(indiceVisible)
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
    if (leyendo || enPrimerCuadro || rastreando) {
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
