export type FuenteArchivo = {
  cargar: (archivo: File) => void
  liberar: () => void
}

export function crearFuenteArchivo(video: HTMLVideoElement): FuenteArchivo {
  let urlActual: string | null = null

  function liberar(): void {
    video.pause()
    video.removeAttribute('src')
    video.load()
    if (urlActual) {
      URL.revokeObjectURL(urlActual)
      urlActual = null
    }
  }

  function cargar(archivo: File): void {
    liberar()
    urlActual = URL.createObjectURL(archivo)
    video.src = urlActual
  }

  return { cargar, liberar }
}
