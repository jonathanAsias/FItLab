import { describe, expect, it } from 'vitest'
import { nombreApp } from './nombreApp'

describe('nombreApp', () => {
  it('devuelve el nombre FitLab', () => {
    expect(nombreApp()).toBe('FitLab')
  })
})
