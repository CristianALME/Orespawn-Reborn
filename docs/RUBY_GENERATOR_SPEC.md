# Especificación del Ruby Mob Generator

## Objetivo

Automatizar la creación de criaturas Ruby partiendo de entidades originales
completas y conservando sus particularidades.

## Principio fundamental

Clonar y transformar selectivamente.
No reconstruir una criatura vanilla desde una plantilla simplificada.

## Arquitectura prevista

- profiles/: configuración específica de cada criatura.
- adapters/: transformaciones por familia o comportamiento.
- templates/: estructuras de referencia.
- validators/: comprobaciones de integridad.
- tests/: pruebas y regresiones.

## Adaptadores previstos

Behavior Adapter:
- Componentes.
- Eventos.
- Grupos.
- Familias.
- Objetivos de IA.

Resource Adapter:
- Entidad cliente.
- Texturas.
- Animaciones.
- Controladores.
- Render controllers.

Geometry Adapter:
- Geometrías agrupadas en minecraft:geometry.
- Geometrías declaradas mediante claves directas.

AI Adapter:
- Estrategias de selección de objetivos.
- Exclusiones.
- Familias de aliados y enemigos.

## Modos de funcionamiento

1. inspect: inspeccionar la entidad original.
2. dry-run: mostrar los cambios previstos sin escribir.
3. generate: generar en una carpeta aislada.
4. validate: verificar archivos y referencias.
5. install: instalación explícita y aprobada.

## Reglas de seguridad

- Nunca sobrescribir archivos existentes.
- Nunca modificar Ruby Zombie ni Ruby Creeper.
- Nunca modificar entidades vanilla.
- No reemplazar texto indiscriminadamente.
- No eliminar referencias que no se hayan entendido.
- No instalar contenido automáticamente.

## Primeras pruebas

1. Reproducir la estructura Ruby Zombie.
2. Reproducir la estructura Ruby Creeper.
3. Comparar resultados con los originales funcionales.
4. Probar una tercera criatura, preferiblemente Skeleton.
5. Ejecutar validación completa.

## Criterio de éxito

El generador debe crear una entidad nueva sin alterar las originales,
conservar las particularidades del mob y producir un informe de diferencias.
