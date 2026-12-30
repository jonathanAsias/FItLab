import './style.css'
import { montarPantallaCargaVideo } from './ui/pantallaCargaVideo.ts'

const raiz = document.querySelector('main')
if (raiz instanceof HTMLElement) {
  montarPantallaCargaVideo(raiz)
}
