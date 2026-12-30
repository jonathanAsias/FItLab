---
name: validar-metricas
description: Usar al crear o modificar cálculos de velocidad, tempo, repeticiones o ángulos.
---
1. Escribe pruebas con señales sintéticas de resultado conocido: normal, con ruido, con cuadros perdidos y con fps irregulares.
2. Ejecuta las pruebas antes y después del cambio.
3. Verifica unidades y divisiones por cero.
4. Si hay datos de referencia en `validacion/`, reporta el error medio y el sesgo.
5. No ajustes umbrales solo para que pase un video; explica cada cambio.
