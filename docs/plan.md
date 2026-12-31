# Plan de construcción

## Cómo trabajar cada tarea
1. Chat nuevo en Cursor por cada tarea.
2. Pide plan corto, apruébalo y deja que construya.
3. Ejecuta `npm test` y `npm run build`, y pruébalo tú.
4. Si funciona: commit. Marca la casilla.
5. Si falla dos veces: vuelve al último commit, aclara la especificación y repite.

No pases de fase sin cumplir "Listo cuando".

## Fase 0. Preparación (sin código)
- [ ] Instalar Node LTS y Git.
- [ ] Hablar con 3 intermedios estancados.
- [ ] Grabar al menos 1 serie de cada uno: vista lateral, celular fijo, disco visible, adhesivo de color, 60 fps si se puede.
- [ ] Anotar a mano repeticiones y peso de cada video. Guardarlos en `validacion/` (fuera de Git).
- [ ] Conseguir un entrenador para revisar las reglas.

Listo cuando: hay 3 videos anotados.

## Fase 1. Base del proyecto
- [ ] Vite + TypeScript estricto + Vitest, con las carpetas de `docs/arquitectura.md`.
- [ ] `.gitignore` que excluya `validacion/`.
- [ ] Publicar en Vercel o Netlify (HTTPS) y abrir en el celular.

Mensaje: "Lee AGENTS.md y docs/. Crea solo la base del proyecto (fase 1 de docs/plan.md). Propón el plan antes."
Listo cuando: una página vacía abre en tu celular y pasa una prueba de ejemplo.

## Fase 2. Seguir la barra
- [ ] Cargar un video y reproducirlo.
- [ ] Marcar el adhesivo y seguirlo cuadro a cuadro.
- [ ] Dibujar la trayectoria; permitir volver a marcar.
- [ ] Calibrar con el diámetro del disco.

Nota: la calibración con el diámetro del disco sigue pendiente. La tarea 3 solo cubrió marcar el centro del disco; faltan los dos bordes opuestos y el diámetro en cm (paso 3 de la spec 001).

Mensaje: "Implementa los pasos 1 a 3 de la spec 001 y el dibujo de la trayectoria. Usa el tiempo real de cada cuadro. Si se pierde la barra, indícalo."
Listo cuando: la trayectoria coincide con lo que se ve en los 3 videos.

## Fase 3. Repeticiones y velocidad
- [ ] Pruebas con señales sintéticas.
- [ ] Fases, repeticiones, tiempos, velocidad media, recorrido y pérdida de velocidad.
- [ ] Ángulos de rodilla y cadera con Pose Landmarker.
- [ ] Descartar una repetición y recalcular. Exportar CSV.

Mensaje: "Implementa en src/core las métricas de la spec 001 usando /validar-metricas. Primero las pruebas."
Listo cuando: se cumplen los criterios de aceptación de la spec 001.

## Fase 4. Validar (no saltar)
- [ ] Antes de medir, acordar con el entrenador el error máximo aceptable.
- [ ] Medir los mismos videos en Kinovea y comparar repetición por repetición.
- [ ] Anotar error medio y sesgo en `docs/validacion.md`.

Listo cuando: el error está dentro del límite. Si no, volver a las fases 2 y 3.

## Fase 5. Experiencia y puntos a mejorar
- [ ] Guía de encuadre e indicador de confianza.
- [ ] Máximo 2 puntos a mejorar, con reglas aprobadas por el entrenador.
- [ ] Pantallas finales y estados de error.

Mensaje: "Escribe la spec 002 (encuadre, confianza y puntos a mejorar). Pregúntame las reglas; no las inventes."
Usa `/revision-ux` antes de cerrar.
Listo cuando: alguien que no conoce la app analiza un video sin ayuda.

## Fase 6. Registro
- [ ] Guardar en el celular: fecha, ejercicio, peso (kg o lb), repeticiones, repeticiones en reserva, sueño (a mano), tipo de serie (tradicional, top set, back-off, drop set) y versión del algoritmo.
- [ ] Ver progreso semanal, exportar y borrar datos.

Mensaje: "Escribe la spec 003 (registro e historial) y espera mi aprobación."
Listo cuando: los datos siguen ahí al cerrar y abrir la app.

## Fase 7. Beta de 6 semanas
- [ ] Consentimiento claro. Son datos de salud: revisa la Ley 1581 de 2012.
- [ ] Probar en Android y iPhone.
- [ ] Cada semana: preguntar qué falló, qué consejo sirvió y qué no.
- [ ] Anotar fallos y arreglar primero los de medición.

Listo cuando: puedes decidir con datos si seguir, cambiar o parar (ver "Éxito" en producto.md).

## Después de la beta, una spec por vez
Cámara en vivo, ciclos de fuerza e hipertrofia, voz, peso muerto y press, powerlifting, ciclo menstrual, reloj (requiere app nativa o Capacitor), vista de entrenador y halterofilia.
