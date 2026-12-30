import { describe, expect, it } from 'vitest'
import { esArchivoVideo } from './esArchivoVideo'

describe('esArchivoVideo', () => {
  it('acepta un tipo MIME de video', () => {
    expect(esArchivoVideo({ type: 'video/mp4', name: 'serie.mp4' })).toBe(true)
  })

  it('acepta un archivo sin tipo si la extensión es de video', () => {
    expect(esArchivoVideo({ type: '', name: 'sentadilla_mp.mp4' })).toBe(true)
  })

  it('rechaza un archivo que no es video', () => {
    expect(esArchivoVideo({ type: 'image/png', name: 'foto.png' })).toBe(false)
  })
})
