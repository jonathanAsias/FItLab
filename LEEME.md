# Cómo usar este paquete

## Método: especificación ligera + iteraciones
Escribe la especificación de UNA funcionalidad, constrúyela en pasos cortos, pruébala con videos reales y corrige la especificación. Después pasa a la siguiente.

## Pasos
1. Copia todo el contenido de esta carpeta (incluida `.cursor`, que puede verse oculta) a la raíz de un proyecto vacío y ábrelo en Cursor.
2. Inicia Git: `git init`.
3. Opcional, con Node instalado, agrega skills de terceros (revisa su contenido antes de usarlas):

```bash
npx skills add anthropics/skills --skill frontend-design
npx skills add vercel-labs/agent-skills --skill web-design-guidelines
```

4. Sigue `docs/plan.md` fase por fase. Trae los mensajes para copiar en Cursor.
5. Al terminar cada tarea: pruebas, revisión y commit.
6. Antes de dar por lista una pantalla: `/revision-ux`. Después de tocar cálculos: `/validar-metricas`.

Si el proyecto crece, puedes evaluar GitHub Spec Kit, que formaliza el ciclo especificar, planear, dividir en tareas e implementar.
