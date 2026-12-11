# Informe de verificación — Etapa 1, Combat-Zombie-Core v3

**Fecha:** 2026-12-11. **Base:** commit `7fbbc10`, rama
`feature/fenixia-first-slice`, repo `CristianALME/Orespawn-Reborn`.
**Alcance:** 28 Ruby vivas (excluidas bee/wolf/nautilus, retiradas; zombie/creeper,
protegidas, son la referencia). 10 archivos parcheados, 18 sin parche (12 ya
correctos + 4 con ataque en grupos por diseño vanilla + 2 protegidas).

Método: lectura directa de los JSON del clon (commit `7fbbc10`) y de los 10
parcheados; comprobación de JSON válido, selectores de combate (target /
`hurt_by_target` / `area_attack` / `knockback_roar`) con el jugador como
inclusión, presencia y alcanzabilidad del ataque principal desde el spawn, y
referencias a grupos en eventos. No se ha ejecutado Minecraft ni se ha
modificado el repo clonado.

---

## 1. Chequeos globales

| Chequeo | Resultado |
|---|---|
| JSON válido (10 parcheados) | ✅ 10/10 parsean sin error |
| Originales en `originals/` idénticos a `7fbbc10` | ✅ 10/10 (diff vacío contra el clon) |
| Ningún selector de combate incluye al jugador | ✅ 0/28 (ver §2, nota del Creeper) |
| Target en `components` (28 Ruby vivas) | ✅ 28/28 (18 ya lo tenían + 6 movidos en v3 + zombie/creeper + 3 de los 4 "sin cambio"*) |
| Ataque principal presente y alcanzable desde el spawn | ✅ 28/28 con las salvedades de §3 |
| Referencias a grupos eliminados en eventos (10 parcheados) | ✅ 0 referencias colgantes |
| Duplicados target/ataque tras mover a `components` | ✅ 0 (el grupo de origen ya no los contiene) |
| Sintaxis del archivo de Resurrección propuesto | ✅ `node --check` OK |

\* Los 4 "sin cambio" (blaze, creaking, hoglin, pillager) ya tenían el target en
`components` en `7fbbc10`; su ataque vive en grupos añadidos al spawn o por
sensor, documentado en §3.

## 2. El jugador en los selectores

Comprobados los filtros de `nearest_attackable_target`,
`nearest_prioritized_attackable_target`, `hurt_by_target`, `area_attack` y
`knockback_roar` (filtros de daño y de empuje) de las 28 Ruby vivas:
**ninguno incluye al jugador como objetivo**. El jugador solo aparece como
exclusión (`!= player`) o en comportamientos que no son selectores de ataque
(`interact` de shulker/piglin, `avoid_mob_type` de evoker/guardian, el
`damage_sensor` del creaking invocado por corazón).

**Nota — el Creeper usa operadores numéricos:** su filtro es
`AND [ monster (operator 0 = ==), player (operator 1 = !=),
orespawn_ruby_ally (1 = !=), orespawn_boss (1 = !=) ]`. En Bedrock los
operadores de filtro pueden ser numéricos (0 = igual, 1 = distinto); el
jugador está correctamente excluido. Además el Creeper no tiene
`hurt_by_target` y su target es prioridad 1 (no 2): diferencia preexistente,
no tocada.

**Corrección de seguridad aplicada en v3:** el `knockback_roar` del ravager
solo excluía `ravager` / `illager`; ahora excluye también `player` y
`orespawn_ruby_ally` (ver README).

## 3. Alcanzabilidad por mob (target + ataque desde el spawn)

| Mob | Target | Ataque principal | Alcanzable desde el spawn | Notas |
|---|---|---|---|---|
| **zombie** (ref.) | components p2 r25 | melee p4 + daño 3, components | ✅ | Referencia. |
| **creeper** (ref.) | components p1, filtro `monster` | `swell` + `explode` (grupos por estado), components | ✅ | Referencia. Sin `hurt_by_target`. |
| **spider** (v3) | components p2 r25 | melee p3, components | ✅ | Salto queda en grupos (identidad). |
| **cave_spider** (v3) | components p2 r25 | melee p3 + daño 2 base, components; veneno por dificultad en grupos | ✅ | Veneno 0/7/15 s según dificultad, no tocado. |
| **piglin** (v3) | components p2 r25 | melee/ranged en `melee_unit`/`ranged_unit` | ✅ con salvedad | Sorteo 50/50 en `entity_spawned` (95% adulto). ⚠️ Riesgo bebé (README). Tablas de equipo ausentes (§4). |
| **piglin_brute** (v3) | components p2 r25, priorizado | melee p4 + daño 7 en `melee_unit` | ✅ | `entity_spawned` añade `melee_unit` directo. Tabla de equipo ausente (§4). |
| **ravager** (v3) | components p2 r25, `max_dist` 16 | `delayed_attack` p4 en `minecraft:hostile` | ✅ | `hostile` se añade al spawn; se quita solo al aturdirse (diseño). Roar corregido (§2). Sin `charge_attack` en el archivo (no inventado). |
| **vindicator** (v3) | components p2 r25, `max_dist` 12 | melee p3 + daño 8, components | ✅ | Grupo `vindicator_johnny` eliminado (idéntico al de target). |
| **silverfish** (v3) | components p2, `max_dist` 8→25 | melee p4 + daño 1, components | ✅ | El `max_dist` 8 era su cuello de botella real. |
| **skeleton** (v3) | components p2 r25, `max_dist` 35 | ranged en grupos (conmutador) / melee fallback en grupo | ✅ con salvedad | Ranged duplicado de `components` eliminado; el conmutador por grupos es la única fuente de verdad. ⚠️ `skeleton_gear.json` ausente: sin arco asegurado (§4). |
| **slime** (v3) | components p2 r25 | `area_attack` large 4 / medium 2 por tick, grupos por tamaño | ✅ | Filtro cambiado de player/golems al filtro Ruby. Pequeño sin daño (identidad). |
| **magma_cube** (v3) | components p2 r25 | `area_attack` large 6 / medium 4 / small 3 por tick | ✅ | Filtro cambiado igual que el slime. Los 3 tamaños defienden. |
| **blaze** | components p2 r25 | melee/ranged en `melee_mode`/`ranged_mode` | ✅ | Doble modo por `mode_switcher` (añadido al spawn, sensor ≤2 / ≥3 bloques). No movido: rompería el cambio de modo. |
| **creaking** | components p2 r25 | melee en `hostile_unobserved` | ⚠️ condicional | Solo pega cuando nadie lo mira (identidad). Con `/summon` no tiene `damage_sensor` (salud 1, muere de un golpe); la invulnerabilidad solo vive en `spawned_by_creaking_heart`. No es un fallo de target. |
| **hoglin** | components p2 r25, `max_dist` 16 | melee en `hoglin_adult` [3,9] / `hoglin_baby` 1 | ✅ | Grupos añadidos al spawn por trigger. ⚠️ Trampa de test: fuera del Nether se zombifica a zoglin a los 15 s. |
| **pillager** | components p2 r25 | ranged en `minecraft:ranged_attack` / melee en `minecraft:melee_attack` | ✅ | `entity_spawned` añade `ranged_attack`; el cambio a melee bajo el agua es identidad. ⚠️ `pillager_gear.json` ausente (§4). |
| **breeze** | components | `fire_at_target`, components | ✅ | Sin bloqueador. Anomalía preexistente sin tocar: eventos que referencian `minecraft:playing_idle_ground_sound`, grupo que no existe en el archivo. |
| **elder_guardian** | components | `guardian_attack`, components | ✅ | Sin bloqueador. |
| **enderman** | components | melee, components | ✅ | Sin bloqueador. `on_calm` re-añade `angry`: verificar en juego que no se quede enfadado. |
| **endermite** | components | melee, components | ✅ | Sin bloqueador. Sin `follow_range` (preexistente). |
| **evocation_illager** | components | `summon_entity`, components | ✅ | ⚠️ Invoca `minecraft:vex` **vanilla**, no `ruby_vex` (sin resolver, §4). |
| **ghast** | components | `ranged_attack`, components | ✅ | Sin bloqueador. Tiene `minecraft:cannot_be_attacked` (preexistente, no tocado). |
| **guardian** | components (+ duplicado en `guardian_aggressive`) | `guardian_attack`, components (+ grupo) | ✅ | Duplicado target/ataque en components y grupo: no se ha tocado porque el grupo se añade por trigger y no bloquea el spawn; verificar en juego que no haya doble disparo. |
| **phantom** | components | `swoop_attack`, components | ✅ | Sin bloqueador. |
| **shulker** | components | `ranged_attack`, components | ✅ | Sin bloqueador. `ranged_attack` sin prioridad (preexistente). |
| **vex** | components | `charge_attack`, components | ✅ | Sin bloqueador. Sin `follow_range` (preexistente). |
| **warden** | components | melee + `sonic_boom`, components | ✅ | Verificado en `332ff0ec`. `follow_range: 30` como número suelto (preexistente). |
| **witch** | components, priorizado | `ranged_attack`, components | ✅ | Sin bloqueador. |

## 4. Lo que queda sin resolver (con evidencia)

1. **11 tablas de equipo ausentes — no inventadas.**
   En `Orespawn_BP/loot_tables/entities/` solo existe `fenixia.json`.
   Referenciadas y ausentes: `piglin_gear_ranged`, `piglin_gear_melee`,
   `piglin_brute_gear`, `pillager_gear`, `pillager_captain_equipment`,
   `skeleton_gear`, `vex_gear`, `vindicator_gear`,
   `vindicator_captain_equipment`, `zombie_equipment`,
   `zombie_rider_equipment`. Consecuencia: no se puede asegurar que
   Skeleton / Pillager / Piglin / Piglin Brute aparezcan con su arma; si
   Minecraft no resuelve la tabla contra vanilla, el esqueleto cae siempre
   al fallback melee y el pillager/piglin pueden quedarse sin arma. Tampoco
   existen las loot tables de drops (`blaze.json`, `breeze.json`, etc.):
   afecta a los drops, no al ataque.
2. **Mensajes de consola de Skeleton y Piglin al invocar** (reportados por
   el usuario el 11-12): no capturados aún. Sin el texto exacto no se puede
   atribuir a una tabla ausente, a un componente o a la versión del pack.
3. **Versión 1.0.3 no confirmada en Minecraft.** Los manifests 1.0.3 están
   preparados (`manifest-bp-1.0.3.json`, `manifest-rp-1.0.3.json`) pero el
   usuario no los había reemplazado a las 16:36 del 11-12. El test del 11-12
   (Zombie perfecto, Piglin/Brute/Skeleton sin cambio) puede haber corrido
   con el pack viejo: Minecraft identifica el pack por UUID + versión y
   reimportar la misma versión no lo sustituye. **Etapa 0 antes de atribuir
   ningún fallo en juego al código de `7fbbc10`.**
4. **Riesgo bebé piglin** (v3): con el target en `components`, un bebé
   (5% del spawn) adquiere objetivo y `on_target_acquired` le dispara
   `become_angry_event` (grupo `angry`, 30 s, broadcast a 16 bloques).
   Debe huir (`panic` p1 > target p2), pero hay que vigilarlo en el test.
5. **Creaking con `/summon`:** salud 1 y sin `damage_sensor`; muere de un
   golpe. Solo es invulnerable cuando lo invoca un corazón de creaking.
   Decisión pendiente: si se quiere que sobreviva en test, hay que decidir
   si se le da el sensor al spawn (cambia su identidad vanilla).
6. **Evoker invoca `minecraft:vex` vanilla**, no `ruby_vex`. La invocación
   del evoker Ruby es un enemigo vanilla que ataca al jugador. Sin resolver:
   cambiar el `summon_entity` a `orespawn:ruby_vex` es un cambio de
   identificador en un componente vanilla; no se ha hecho sin revisar.
7. **Wither / Iron Golem en `SPECIAL_ALLOWED`** (`rubyKillHistory.js`):
   el Wither entra en el historial de Resurrección y resucitaría como
   Wither vanilla hostil. Propuesta de corrección en el README (quitarlos
   de `SPECIAL_ALLOWED`) y en el archivo de Resurrección propuesto.
8. **Sub-variantes de Resurrección sin cablear:** el historial guarda
   `variant` / `markVariant` / `skinId`, pero `prepareSummon` no los aplica;
   Stray/Bogged perderían su flecha especial al resucitar como
   `ruby_skeleton`. Pendiente aparte (no inventado).
9. **Anomalías preexistentes sin tocar** (verificar en juego, no bloquean
   el ataque): guardian con target/ataque duplicados en components y grupo;
   enderman con `on_calm` que re-añade `angry`; breeze y zombie con eventos
   que referencian grupos inexistentes (`minecraft:playing_idle_ground_sound`,
   `minecraft:on_foot`); ghast con `minecraft:cannot_be_attacked`;
   endermite/vex sin `follow_range`; shulker con `ranged_attack` sin
   prioridad; warden con `follow_range: 30` como número suelto.
10. **Recetas rotas y RP (fuera de esta etapa):** 12 recetas rotas, 18/31
    entidades cliente con problemas de animación, 23 archivos `.bak` en el
    BP, curva XP incoherente — documentados en
    `auditoria-estado-real.md`, etapas 2 y 3 del roadmap.

## 5. Archivos entregados

```
patches/combat-zombie-core-v3/
├── ruby_spider.json / ruby_cave_spider.json / ruby_piglin.json
├── ruby_piglin_brute.json / ruby_ravager.json / ruby_vindicator.json
├── ruby_silverfish.json / ruby_skeleton.json / ruby_slime.json
├── ruby_magma_cube.json            (10 JSON completos corregidos)
├── originals/                      (10 originales de 7fbbc10)
├── diffs/                          (10 diffs original -> v3)
├── changes.json
├── README.md
├── informe-verificacion-v3.md     (este archivo)
└── rubyResurrection-v3-PROPUESTO.js (propuesta, no parche del repo)
```

**No modificado:** el repo clonado (`~/workspace/projects/orespawn-reborn/repo`
sigue en `7fbbc10`, limpio), no se ha hecho push, no se ha ejecutado
`tools/integrar-ruby.js`.
