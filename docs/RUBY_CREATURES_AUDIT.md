# Auditoría de criaturas Ruby

Fuente: auditoría del paquete OrespawnReborn_Auditoria.zip.
Fecha: 2026-12-07.

## 1. Ruby Zombie

Behavior Pack:
- Orespawn_BP/entities/ruby_zombie.json

Resource Pack:
- Orespawn_RP/entity/ruby_zombie.entity.json
- Orespawn_RP/models/entity/ruby_zombie.geo.json
- Orespawn_RP/models/entity/ruby_baby_zombie.geo.json

Texturas:
- textures/entity/ruby/zombie/ruby_zombie
- textures/entity/ruby/zombie/ruby_baby_zombie

### Características conservadas

- Comportamientos de Zombie adulto y bebé.
- Equipamiento.
- Jinetes y monturas.
- Capacidad de romper puertas.
- Eventos de nacimiento y aparición.
- Animaciones humanoides y de Zombie.
- Animaciones relacionadas con lanzas.
- Estructura de variantes original.

### Adaptaciones confirmadas

- Identificador independiente: orespawn:ruby_zombie.
- Familias de aliados Ruby.
- Selección de objetivos hostiles.
- Exclusiones de objetivos aliados.
- Eliminación de la transformación a ahogado.
- Geometrías y texturas propias.
- Render controller Ruby.

### Geometría

El archivo ruby_zombie.geo.json utiliza la clave
minecraft:geometry con un array de geometrías.

- geometry.ruby_zombie: 10 huesos.
- geometry.ruby_baby_zombie: 8 huesos.

Existe también ruby_baby_zombie.geo.json con geometry.zombie.baby.
La entidad cliente apunta a geometry.ruby_baby_zombie en el archivo combinado.

No eliminar el archivo independiente sin comprobar sus referencias.

## 2. Ruby Creeper

Behavior Pack:
- Orespawn_BP/entities/ruby_creeper.json

Resource Pack:
- Orespawn_RP/entity/ruby_creeper.entity.json
- Orespawn_RP/models/entity/ruby_creeper.geo.json

Fuentes:
- Art_Source/ruby_creeper_template.json
- Art_Source/ruby_creeper_ally.json

### Características conservadas

- Explosión.
- Carga.
- Estados de explosión.
- Eventos de carga y explosión.
- Animaciones de patas, cabeza e hinchamiento.
- Renderizado normal y cargado.

### Adaptaciones confirmadas

- Identificador: orespawn:ruby_creeper.
- Familia orespawn_ruby_ally.
- Selección de objetivos hostiles.
- Exclusión de jugadores, aliados y jefes.
- Recursos y render controllers independientes.

### Geometría

El archivo ruby_creeper.geo.json utiliza claves directas en la raíz:

- geometry.ruby_creeper.v1.8
- geometry.ruby_creeper.charged.v1.8

No utiliza la misma estructura que la geometría del Zombie.

## 3. Diferencias importantes

Zombie:
- Familia humanoide.
- Variantes adulto y bebé.
- Animaciones compartidas con humanoides.
- Selección de objetivos basada en una lista de familias y exclusiones.

Creeper:
- Familia de geometría propia.
- Variante cargada.
- Animaciones y controladores específicos.
- Selección de objetivos mediante condiciones diferentes.

## 4. Consecuencia para el generador

No utilizar una plantilla universal.

Implementar adaptadores por familia de comportamiento y recursos.
Conservar componentes, eventos y variantes originales.
Aplicar cambios mediante transformaciones estructuradas y explícitas.

## 5. Limitaciones de la auditoría

El ZIP no contiene todos los archivos originales del Resource Pack vanilla
del Creeper. Por ello no se puede certificar cada diferencia entre su
Resource Pack original y el Ruby.

Tampoco contiene el historial Git.
