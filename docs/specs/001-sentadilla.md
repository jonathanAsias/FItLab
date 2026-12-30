# Spec 001: análisis de una serie de sentadilla desde video cargado

## Alcance
Solo video cargado. La cámara en vivo es la spec 002.

## Pasos del usuario
1. Carga un video lateral.
2. Toca el adhesivo de color de la barra.
3. Marca dos bordes opuestos del disco e ingresa el diámetro (cm).
4. Ve los resultados.

## Salida por repetición
Tiempo excéntrico, pausa, tiempo concéntrico, velocidad media concéntrica, recorrido, ángulo mínimo de rodilla y cadera. Además, pérdida de velocidad frente a la mejor repetición y exportación CSV.

## Criterios de aceptación
- Con una señal sintética de 5 repeticiones, detecta 5 y los tiempos tienen error menor de 0,05 s.
- Sacar y guardar la barra no cuenta como repetición.
- Si la barra se pierde durante una repetición, esa repetición sale como "no medida".
- En videos reales, el conteo coincide con el conteo manual.

## Pendiente de definir con datos reales
Umbrales de inicio y fin de fase, filtro de suavizado y confianza mínima.

## Puntos a mejorar y corrección
- Mostrar máximo 2, cada uno ligado a una repetición. Las reglas deben aprobarlas un entrenador antes de la beta.
- El usuario puede volver a marcar la barra o descartar una repetición, y las métricas se recalculan.
