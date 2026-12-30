import './style.css'
import { nombreApp } from './core/nombreApp.ts'

const titulo = document.querySelector('h1')
if (titulo) {
  titulo.textContent = nombreApp()
}
