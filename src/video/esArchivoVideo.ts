const EXTENSIONES_VIDEO = ['.mp4', '.webm', '.mov', '.m4v']

export function esArchivoVideo(archivo: { type: string; name: string }): boolean {
  if (archivo.type.startsWith('video/')) {
    return true
  }

  if (archivo.type !== '') {
    return false
  }

  const nombre = archivo.name.toLowerCase()
  return EXTENSIONES_VIDEO.some((extension) => nombre.endsWith(extension))
}
