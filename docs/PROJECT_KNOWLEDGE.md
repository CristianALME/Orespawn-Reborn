# Orespawn Reborn - Project Knowledge

## Propósito

Este documento es la fuente de conocimiento técnico persistente del proyecto.
Debe actualizarse cuando se incorporen sistemas, criaturas, armas, materiales
o decisiones arquitectónicas importantes.

## Reglas generales

- No modificar sistemas funcionales sin revisar sus dependencias.
- Mantener separados los recursos originales y los personalizados.
- Preferir automatización reproducible frente a modificaciones manuales repetitivas.
- Validar JSON, identificadores y referencias antes de instalar contenido.
- Documentar tanto las decisiones como sus motivos.
- No asumir que dos criaturas comparten la misma IA o estructura interna.

## Convenciones Ruby confirmadas

Familia de aliados:
`orespawn_ruby_ally`

Familia de enemigos personalizados:
`orespawn_hostile`

Familia de jefes:
`orespawn_boss`

Identificador habitual:
`orespawn:ruby_<nombre>`

Las criaturas Ruby invocadas llevan la etiqueta:
`orespawn:ruby_summon`

## Texturas

Las texturas Ruby deben permanecer separadas de las texturas vanilla.

Ejemplos:
- textures/entity/ruby/zombie/
- textures/entity/ruby/creeper/

Durante el desarrollo se utilizan las texturas originales como base.
Las modificaciones visuales se realizan sobre las copias Ruby.

## Sistemas centrales

- scripts/systems/entityRelations.js
- scripts/systems/rubyKillHistory.js
- scripts/systems/rubyResurrection.js
- scripts/systems/weaponAbilities.js

## Regla de seguridad

Ruby Zombie y Ruby Creeper son implementaciones funcionales de referencia.
No utilizarlas como destinos de pruebas ni sobrescribir sus archivos durante
el desarrollo del generador.

## Actualización

Añadir aquí nuevas convenciones cuando sean confirmadas.
Mantener los detalles específicos en los documentos especializados.
