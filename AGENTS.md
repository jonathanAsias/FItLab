# FitLab

App web móvil que analiza ejercicios de fuerza con video: velocidad, tempo, recorrido y técnica.
Usuario: persona de nivel intermedio que está estancada.
MVP: solo sentadilla, vista lateral, desde video cargado.

## Antes de programar
- Lee `docs/producto.md`, `docs/arquitectura.md`, `docs/plan.md` y la especificación activa en `docs/specs/`.
- Si vas a tocar la interfaz, lee también `docs/diseno.md`.
- Si algo es ambiguo o contradictorio, pregunta. No inventes.
- Propón un plan corto y espera aprobación.
- Haz solo la tarea pedida; no adelantes fases.

## Comandos
- `npm run dev`: probar en local
- `npm test`: pruebas
- `npm run build`: compilar

## Reglas
- Vite + TypeScript estricto, sin framework. `@mediapipe/tasks-vision` para la pose.
- Los cálculos son funciones puras en `src/core`, sin DOM ni cámara, con pruebas (Vitest).
- En cálculos, primero la prueba y luego el código.
- Unidades explícitas en los nombres: `velocidadMs`, `duracionS`, `recorridoM`.
- Sin dato confiable, muestra "no medido". Nunca rellenes ni estimes en silencio.
- El video no sale del dispositivo.
- No agregues dependencias sin explicar por qué.
- La interfaz va en español.

## Seguridad
- No es un dispositivo médico.
- Ante dolor, no sugieras progresar; recomienda valoración profesional.
- No inventes reglas de técnica ni cifras de entrenamiento.

## Terminado significa
Compila, pasan las pruebas, se probó en un celular real y la especificación quedó actualizada.