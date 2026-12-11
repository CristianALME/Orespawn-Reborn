# Etapa 1 — Combat-Zombie-Core v3

**Base:** commit `7fbbc10` (`feature/fenixia-first-slice`), repo `CristianALME/Orespawn-Reborn`.
**Objetivo:** que TODAS las Ruby ataquen como Ruby Zombie y Ruby Creeper: adquieren
objetivo hostil desde el spawn y pegan con su ataque propio, sin atacar al jugador
ni a otras Ruby.

**Referencia que funciona (NO tocada):** `ruby_zombie.json` y `ruby_creeper.json` —
target `nearest_attackable_target` pri2, radio 25, `must_see`, `reselect`, con el
filtro Zombie (25 familias hostiles `any_of` + 16 exclusiones `!=`: player,
`orespawn_ruby_ally`, bosses, neutrales). El Creeper usa en su lugar el filtro
genérico `monster` con exclusiones numéricas (`operator: 1` = `!=`), también
correcto; no se ha cambiado.

**Qué hay en esta carpeta:**

| Archivo | Qué es |
|---|---|
| `ruby_*.json` (10) | Archivos completos ya corregidos. Copiar y pegar en `Orespawn_BP/entities/` del PC. |
| `originals/` | Los 10 archivos tal como estaban en `7fbbc10`. |
| `diffs/` | Diff `original -> v3` por archivo. |
| `changes.json` | Resumen máquina de los cambios por archivo. |
| `README.md` | Este archivo. |
| `informe-verificacion-v3.md` | Verificación: JSON válido, sin jugador en selectores, ataque alcanzable desde el spawn, y lo que queda sin resolver. |
| `rubyResurrection-v3-PROPUESTO.js` | **Propuesta, no parche.** Ampliación del mapa `RUBY_CUSTOM_VARIANTS` de `rubyResurrection.js`. No copiar al repo sin revisar el README. |

**No se ha tocado:** el repo clonado, Ruby Sword, Hemorragia, la duración de
Resurrección (600 ticks / 30 s), Fénixia, ni las Ruby retiradas (bee/wolf/nautilus)
ni las protegidas (zombie/creeper).

---

## Regla general de v3

Mover el **target** y el **ataque principal** a `components` solo donde es seguro,
y quitarlos del grupo si se mueven (sin duplicar). Donde el ataque depende de un
grupo por diseño vanilla y ese grupo sí se añade al spawn, **no se mueve**: se
documenta como "sin cambio" y por qué. Nunca se inventan identificadores, tablas
de equipo ni archivos: si una tabla falta, se documenta y se explica qué pasa
sin ella.

---

## Por mob — qué cambió y por qué

### ruby_spider.json
- **Target** `nearest_attackable_target` (p2, radio 25, `attack_interval` 5/5,
  `must_see`, `reselect`, filtro Zombie) movido de `minecraft:spider_hostile` a
  `components`.
- **Melee** `melee_box_attack` (`track_target`, p3) movido de `spider_hostile` y
  de `spider_angry` a `components`. El daño 2 (`minecraft:attack`) ya estaba en
  `components`.
- **Por qué:** la araña dependía de que el spawn disparara `become_hostile`
  para añadir `spider_hostile`; con `/summon` ese camino no siempre se daba y
  la araña se quedaba sin objetivo y sin ataque. Ahora ambos viven en
  `components` y existen desde el primer tick.
- **Se conserva en los grupos:** `leap_at_target` (p4, el salto) en
  `hostile`/`angry`, `minecraft:angry` (10 s) en `angry`, y
  `on_target_acquired` en `hostile`. El salto es identidad de la araña y no
  hace falta para pegar.

### ruby_cave_spider.json
- **Target** (p2, radio 25, `attack_interval` 5/5, `must_see`, `reselect`,
  filtro Zombie) movido de `minecraft:spider_hostile` a `components`.
- **Target duplicado de `spider_angry` (`attack_interval` 10/10) ELIMINADO:**
  dos selectores p2 competían por el mismo objetivo.
- **Melee** `melee_box_attack` (`track_target`, p3) movido de `hostile`/`angry`
  a `components`.
- **Veneno:** `minecraft:attack {damage: 2}` **SIN efecto** añadido en
  `components` como base. Los grupos `spider_poison_easy` / `normal` /
  `hard` (daño 2 + veneno 0/7/15 s según dificultad) lo sustituyen cuando
  están activos y **no se tocan**. No se ha fijado ninguna duración de veneno
  en `components`: fijarla rompería el veneno por dificultad.
- **Se conserva:** `leap_at_target`, `minecraft:angry`, y la secuencia
  `become_hostile` + `become_angry` del spawn, que es la que añade el veneno
  por dificultad.

### ruby_piglin.json
- **Target** `nearest_attackable_target` (p2, radio 25, `persist_time` 5,
  `must_see`, `reselect`, `max_dist` 25, filtro Zombie) movido de
  `alert_for_attack_targets` a `components`.
- **ELIMINADOS los grupos muertos:** `alert_for_attack_targets` (solo contenía
  el target), `take_target_as_response_to_block_break` (nunca se añadía),
  `attack_cooldown` (solo aparecía en `remove`), `zombification_sensor` /
  `start_zombification` / `become_zombie` (el sensor nunca se añadía al spawn,
  así que la zombificación era código muerto; si se reactivara, convertiría
  al Ruby en `minecraft:zombie_pigman` **vanilla**).
- **Eventos actualizados:** los 4 `spawn_adult_*` ya no añaden `alert`;
  `become_calm_event` re-añade solo `angry` (ya no `alert`); eliminados
  `important_block_destroyed_event`, `attack_cooldown_complete_event` y los
  3 eventos de zombificación.
- **NO se mueven `melee_unit` ni `ranged_unit`:** el sorteo 50/50 del spawn,
  `variant` (1 = melee, 0 = ranged) y las tablas `piglin_gear_melee` /
  `piglin_gear_ranged` (ausentes, no inventadas) viven ahí. El ataque sigue
  llegando por `entity_spawned` (95% adulto). Ver "Sin resolver" para las
  tablas de equipo.
- **⚠️ RIESGO DOCUMENTADO (bebés):** con el target en `components`, un bebé
  piglin (5% del spawn) también adquiere objetivo y `on_target_acquired` (en
  `components`) le dispara `become_angry_event`. El bebé no tiene ataque y su
  `panic` (p1) es mayor que el target (p2), así que debe huir, no atacar; pero
  el grupo `angry` (30 s, broadcast a piglins en 16 bloques) se le puede
  añadir. **Vigilar en el test:** si un bebé se queda enfadado o enfada a
  adultos sin motivo, hay que decidir si se acepta o se revierte el target en
  `components` solo para el piglin.

### ruby_piglin_brute.json
- **Target** `nearest_prioritized_attackable_target` (p2, radio 25,
  `persist_time` 5, `must_see`, `reselect`, `max_dist` 25, filtro Zombie,
  una sola entrada) movido de `alert_for_attack_targets` a `components`.
  **Se conserva el tipo priorizado**, no se cambia a
  `nearest_attackable_target`.
- **ELIMINADOS:** `take_target_as_response_to_block_break` (nunca se añadía)
  y los 3 grupos de zombificación (código muerto; si se reactivara convertiría
  al Ruby en `minecraft:zombie_pigman` vanilla).
- **Eventos:** `entity_spawned` ya no añade `alert`; `become_calm_event`
  re-añade solo `angry` (se quitó también la referencia a `attack_cooldown`,
  grupo que ni existía en este archivo); eliminados
  `important_block_destroyed_event` y los eventos de zombificación.
- **NO se mueve `melee_unit`:** daño 7 + `melee_box_attack` p4 + `equipment`
  (`piglin_brute_gear.json`, ausente, no inventada) + `variant` 1 viven ahí,
  y `entity_spawned` lo añade directamente sin sorteo.

### ruby_ravager.json
- **Target** `nearest_attackable_target` (p2, radio 25, `must_see`,
  `reselect`, `max_dist` 16, filtro Zombie) movido de `minecraft:hostile` a
  `components`.
- **El grupo `hostile` SE QUEDA entero** (movement 0.4 — en `components` el
  movement es 0 —, `delayed_attack`, `hurt_by_target` p2, `random_stroll`,
  `mount_pathing`): el `delayed_attack` y el `hurt_by_target` deben
  desaparecer durante el aturdimiento (`become_stunned` quita `hostile`).
  Moverlos a `components` rompería el aturdimiento.
- **🛡️ CORRECCIÓN DE SEGURIDAD en `knockback_roar`:** `knockback_filters` y
  `damage_filters` solo excluían `ravager` / `illager`, así que el rugido
  (daño 6, radio 4) podía empujar y dañar al **jugador** y a **otras Ruby**.
  Ahora excluyen también `player` y `orespawn_ruby_ally`, conservando las
  exclusiones originales. Si el rugido dejara de funcionar en el test,
  revertir solo este cambio.
- **No hay `charge_attack` en el archivo:** el devastador Ruby no embiste; su
  ataque es `delayed_attack` (p4, en `hostile`). No se ha inventado ninguna
  embestida.

### ruby_vindicator.json
- **Target** `nearest_attackable_target` (p2, radio 25, `must_see`,
  `must_see_forget_duration` 40, `reselect`, `max_dist` 12, filtro Zombie)
  movido de `minecraft:default_targeting` a `components`. El rango efectivo
  sigue siendo 12 bloques; igualarlo a 25 sería un cambio de balance, no
  parte de este parche.
- **ELIMINADOS** los grupos `minecraft:default_targeting` y
  `minecraft:vindicator_johnny` (el segundo era byte-idéntico al primero). El
  easter egg "Johnny" deja de tener efecto, que era ninguno con este filtro.
- **Eventos:** eliminado `minecraft:entity_spawned` (solo añadía
  `default_targeting`); quitado `default_targeting` de `spawn_for_raid` y de
  los 4 eventos de capitán/patrulla; eliminados `start_johnny` /
  `stop_johnny`.
- **Melee YA estaba en `components`** (`attack` daño 8 + `melee_box_attack`
  p3). No se mueve nada más.

### ruby_silverfish.json
- **Melee** `melee_box_attack` (`track_target`, p4) movido de
  `minecraft:silverfish_angry` a `components`; daño 1 ya estaba en
  `components`. El silverfish ya no depende del ciclo calm → angry
  (`on_target_acquired`) para poder pegar.
- **`max_dist` del target: 8 → 25.** Con `max_dist` 8 el silverfish solo
  adquiría objetivo a 8 bloques aunque `within_radius` dijera 25; era su
  cuello de botella real en el test.
- **Se conservan en el grupo `angry`:** `minecraft:angry` (broadcast, radio
  20, duración -1) y `silverfish_wake_up_friends` (despertar a otros
  silverfish de la piedra). No se mueven: son identidad vanilla, no hacen
  falta para pegar.

### ruby_skeleton.json
- **ELIMINADOS de `components`** el `ranged_attack` duplicado (intervalo 3/3,
  rango 0–15, p0) y el `shooter` (`minecraft:arrow`): ya existen idénticos en
  los grupos `minecraft:ranged_attack` / `minecraft:ranged_attack_hard`, con
  el sensor de dificultad y el sonido `"bow"`.
- **Por qué:** con arco, el esqueleto disparaba desde `components` y desde el
  grupo a la vez; sin arco, el `environment_sensor` de `components` dispara
  `melee_mode`, pero el ranged de `components` (p0) no lo quitaba ningún
  evento y podía tapar al melee del grupo. Ahora el conmutador por grupos es
  la única fuente de verdad: con arco dispara, sin arco pasa limpiamente a
  melee (daño 2, `melee_box_attack` p4 en `minecraft:melee_attack`).
- **Se CONSERVA en `components`** el `environment_sensor` con el trigger
  `melee_mode` cuando `has_ranged_weapon == false` (y bajo el agua, y en
  nieve polvo): es el que dispara el cambio a melee.
- **NO se mueve `melee_attack` a `components`:** el esqueleto es a distancia
  por identidad; el melee es solo el fallback sin arco / bajo el agua.
- **SIN RESOLVER:** la tabla `skeleton_gear.json` **NO existe** en
  `Orespawn_BP/loot_tables/entities/` (solo existe `fenixia.json`). Sin ella
  no se puede asegurar que el esqueleto aparezca con arco; si Minecraft no
  resuelve la tabla contra vanilla, siempre caerá al fallback melee.
  Verificar en juego: invocar y mirar si lleva arco en la mano + revisar el
  content log. **No se ha inventado la tabla.**

### ruby_slime.json
- **`area_attack` de `slime_large` (4 daño/tick) y `slime_medium` (2 daño/tick):**
  `entity_filter` cambiado de `any_of [player, irongolem, snowgolem]` al
  filtro Ruby (25 familias hostiles + exclusiones player /
  `orespawn_ruby_ally` / bosses / neutrales). Sin tocar `damage_per_tick`,
  `damage_cooldown` (0.5) ni `damage_range` (0.15).
- **NO se mueve `area_attack` a `components`:** el daño es por tamaño y el
  tamaño vive en grupos.
- **El slime pequeño NO se toca:** no tiene `area_attack` y su `attack` es
  daño 0 (identidad vanilla). Solo grande/mediano defienden; si se quiere que
  el pequeño dañe, es una decisión aparte (añadirle `area_attack` con daño
  1/tick).
- `slime_attack` (persecución a saltos, p3) ya estaba en `components`. Sin
  `hurt_by_target` en ningún sitio (preexistente).

### ruby_magma_cube.json
- **`area_attack` de `slime_large` (6 daño/tick), `slime_medium` (4) y
  `slime_small` (3):** `entity_filter` cambiado de `any_of [player,
  irongolem]` al filtro Ruby (25 familias + exclusiones player /
  `orespawn_ruby_ally` / bosses / neutrales). Sin tocar `damage_per_tick`,
  `damage_cooldown` (0.5) ni `damage_range` (0.15). A diferencia del slime,
  aquí los 3 tamaños tienen `area_attack` y los 3 defienden tras el cambio.
- **NO se mueve `area_attack` a `components`:** el daño es por tamaño y el
  tamaño vive en grupos. `slime_attack` (p3) ya estaba en `components`.

---

## Sin cambio (documentado, no es un olvido)

| Mob | Por qué no se parchea |
|---|---|
| **blaze** | Target ya en `components` (p2, radio 25). El ataque es doble modo por diseño vanilla: `mode_switcher` (añadido al spawn) cambia entre `melee_mode` (melee ≤2 bloques) y `ranged_mode` (proyectiles ≥3). Moverlo rompería el cambio de modo. |
| **creaking** | Target ya en `components`. El melee vive solo en `hostile_unobserved`: es su identidad (se congela cuando se le mira). Moverlo a `components` lo convertiría en un zombie con skin de creaking. Además tiene salud 1 y, con `/summon`, no tiene `damage_sensor` (la invulnerabilidad solo vive en el grupo `spawned_by_creaking_heart`): muere de un golpe. No es un problema de target. |
| **hoglin** | Target ya en `components` (p2, radio 25, `max_dist` 16). El melee vive en los grupos `hoglin_adult` (daño [3,9]) / `hoglin_baby` (daño 1), ambos añadidos al spawn por trigger. No se mueve el daño: es por edad. ⚠️ Trampa de test: fuera del Nether se zombifica a zoglin a los 15 s. |
| **pillager** | Target ya en `components`. El ataque a distancia vive en el grupo `minecraft:ranged_attack`, que `entity_spawned` añade directamente, y el conmutador a melee bajo el agua es identidad. No se mueve. ⚠️ Riesgo real: falta `pillager_gear.json` (sin ballesta). Ver "Sin resolver". |
| **breeze, elder_guardian, enderman, endermite, evocation_illager, ghast, guardian, phantom, shulker, vex, warden, witch** | Target y ataque principal ya en `components` con el patrón Zombie. Sin bloqueador duro para atacar con `/summon`. Solo anomalías menores a verificar en juego (ver informe de verificación). |
| **zombie, creeper** | Protegidas. Son la referencia. |
| **bee, wolf, nautilus** | Retiradas por decisión. No se parchean. |

---

## Resurrección — propuesta aparte (`rubyResurrection-v3-PROPUESTO.js`)

**Problema hoy:** `RUBY_CUSTOM_VARIANTS` solo tiene zombie y creeper, y
`getRubySummonType` devuelve el tipo original cuando no hay mapeo (`?? originalTypeId`).
Resultado: un hostil muerto resucita como **vanilla hostil** y te ataca a ti.

**La propuesta (archivo aparte, NO aplicado):**
- Mapa ampliado de 2 a **38 entradas**: las 28 Ruby vivas en 1:1, más ramas:
  husk / drowned / zombie_villager / zombie_villager_v2 → `ruby_zombie`;
  stray / bogged / wither_skeleton / parched → `ruby_skeleton`;
  zoglin → `ruby_hoglin`; zombie_pigman → `ruby_piglin`.
- `getRubySummonType` devuelve **null** sin mapeo, y la invocación se salta
  (la víctima queda en el historial) en vez de invocar un enemigo vanilla.
- Sin cambios en `LIFETIME_TICKS` (600), `TARGET_INTERVAL` (10), partículas
  (`minecraft:redstone_wire_dust_particle` cada 10 ticks), tag
  `orespawn:ruby_summon` ni exclusión de Ruby/jugador.
- **No cubiertos a propósito:** Wither, Ender Dragon, Iron Golem,
  `zombie_nautilus` (sin Ruby).

**Cambios acompañantes necesarios en `rubyKillHistory.js` (propuestos, no
aplicados):**
1. Quitar `minecraft:wither` y `minecraft:iron_golem` de `SPECIAL_ALLOWED`:
   hoy el Wither entra en el historial y resucitaría como Wither vanilla
   hostil.
2. Admitir explícitamente `minecraft:piglin`, `minecraft:enderman` y
   `minecraft:zombie_pigman` en el historial: son **neutrales** en
   `entityRelations.js` y hoy se rechazan aunque estén mapeados.
3. Pendiente aparte: el historial guarda `variant` / `markVariant` / `skinId`
   pero `prepareSummon` no los aplica al invocar; las diferencias de
   sub-variante (flecha de Stray/Bogged) se pierden. No se ha inventado el
   cableado.

---

## Cómo instalar (en el PC)

1. Copiar los 10 JSON de esta carpeta a
   `Orespawn_BP/entities/` (sobrescribir). Guardar antes una copia de los
   originales (están en `originals/`).
2. **Reemplazar los manifests por los 1.0.3 preparados**
   (`manifest-bp-1.0.3.json`, `manifest-rp-1.0.3.json`): sin el bump de
   versión, Minecraft **no sustituye** el pack viejo (lo identifica por
   UUID + versión) y el test no probaría nada nuevo.
3. Borrar el pack viejo en Minecraft → Ajustes → Almacenamiento, y
   reimportar el `.mcaddon`. O usar development packs (se leen en vivo).
4. Probar en un mundo nuevo: primero el control (Zombie), luego Spider,
   Cave Spider, Piglin, Piglin Brute, Skeleton, y después el resto.
   Capturar los mensajes de consola de Skeleton y Piglin si vuelven a salir.
5. La propuesta de Resurrección **no** se instala todavía: es para revisar
   aparte.

## Sin resolver (resumen)

Ver `informe-verificacion-v3.md` con evidencia. Lo principal:

- **11 tablas de equipo ausentes** (solo existe `fenixia.json` en
  `loot_tables/entities/`): piglin, piglin brute, pillager, skeleton, vex,
  vindicator, zombie, etc. Sin ellas no se puede asegurar que Skeleton /
  Pillager / Piglin aparezcan con su arma. No inventadas.
- **Mensajes de consola de Skeleton y Piglin** al invocar: no capturados aún.
- **Versión 1.0.3 no confirmada en Minecraft**: el test del 11-12 puede haber
  corrido con el pack viejo.
- **Riesgo bebé piglin** (ver arriba) y **creaking salud 1 / sin
  `damage_sensor` con `/summon`**.
- **Evoker invoca `minecraft:vex` vanilla**, no `ruby_vex`.
- **Wither / Iron Golem en `SPECIAL_ALLOWED`** del historial de Resurrección.
