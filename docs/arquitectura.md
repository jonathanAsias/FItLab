# Arquitectura

Flujo en una sola dirección:

fuente de video -> detectores (pose, barra) -> muestras con tiempo -> src/core -> interfaz -> almacenamiento

## Carpetas
- `src/video`: cámara en vivo y archivo, con la misma interfaz.
- `src/vision`: MediaPipe y rastreo de la barra.
- `src/core`: filtrado, fases, repeticiones y métricas. Funciones puras.
- `src/ui`: pantallas y componentes.
- `src/data`: guardado local de sesiones.

## Contrato principal
Muestra = { tiempoS, barra: {xPx, yPx, confianza} | null, puntos: PuntoCorporal[] }

## Decisiones
- El análisis no sabe si la muestra viene de la cámara o de un archivo.
- En vivo solo se usa información pasada; con archivo se puede suavizar con datos futuros.
- Guardar la versión del algoritmo en cada sesión para no comparar resultados incompatibles.
