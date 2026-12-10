# Automatizador de combate Ruby — Orespawn Reborn

Para no parchear mob a mob a mano. Cuando metas un mob nuevo, este
sistema lo convierte en Ruby solo: agresión permanente si es del
Grupo 2, y luego target de combate con el filtro de Ruby Zombie.

## Archivos

- `ruby-auto-combat.js` — el automatizador (Node.js, sin dependencias
  nuevas). Lee con el lector JSONC oficial del proyecto si está
  disponible; si no, usa una reserva mínima y lo avisa.
- `ruby-auto-combat.ps1` — envoltorio para Windows / PowerShell.
- `ruby-combat-rules.json` — el catálogo. Aquí vive la lista de mobs
  por grupo y las reglas por especie. **Para un mob nuevo, solo se
  toca este archivo**, no el código.

## Cómo se usa (en el PC, desde la raíz del proyecto)

Primero copia esta carpeta `automation/` dentro del proyecto, como
`tools\ruby-auto-combat\` (o déjala en la raíz; el script busca
`Orespawn_BP` hacia arriba y acepta `--root`).

```powershell
# 1. Simulación: solo informa, NO toca nada (es el modo por defecto)
.\tools\ruby-auto-combat.ps1 -Mob ruby_spider -DryRun

# 2. Si el informe es correcto, aplicar (hace backup .bak con fecha)
.\tools\ruby-auto-combat.ps1 -Mob ruby_spider -Apply

# 3. Todos los Ruby, solo informe
.\tools\ruby-auto-combat.ps1 -All -DryRun -Out tools\ruby-auto-combat-report.json
```

Con Node directo es igual:

```powershell
node tools\ruby-auto-combat.js --mob ruby_spider --dry-run
node tools\ruby-auto-combat.js --mob ruby_spider --apply
node tools\ruby-auto-combat.js --all --dry-run --out tools\ruby-auto-combat-report.json
```

Si `node` no se encuentra, abre una terminal donde Node.js funcione
(Node 26 en este proyecto). Si PowerShell bloquea `npm`, usa `npm.cmd`;
para `node` no hace falta.

## Qué hace por mob

Filtro de referencia: se lee **en vivo** de
`Orespawn_BP/entities/ruby_zombie.json` en cada ejecución (25
familias hostiles; excluye jugador, `orespawn_ruby_ally`, jefes y
neutrales/pasivos). Si ese archivo no se puede leer, usa el respaldo
embebido en `ruby-combat-rules.json`.

- **Grupo 1** (blaze, breeze, guardian, esqueleto, pillager, etc.):
  solo cambio de target. Sustituye el filtro de
  `nearest_attackable_target`, `nearest_prioritized_attackable_target`
  y `hurt_by_target` en `components`, `component_groups` y `events`,
  colapsa entradas duplicadas a una sola, y normaliza prioridad 2,
  radio 25 y `reselect_targets`. No toca ataque, daño, proyectiles,
  animaciones ni movimiento. Esqueleto: `flee_sun` de prioridad 2 a
  10 (no se elimina, porque con `burns_in_daylight` se quemaría).
- **Grupo 2** (araña, araña de cueva, piglin, piglin brute, enderman):
  **primero** agresión permanente y **luego** target.
  Araña: quita los sensores de luz, nace siempre hostil, el cuerpo a
  cuerpo pasa a `spider_hostile`, y la calma vuelve a hostil.
  Araña de cueva: igual, con secuencia `become_hostile` +
  `become_angry` para no perder el veneno.
  Piglin/Brute: fuera oro, admiración, trueque, sensor de romper
  bloques y zombificación; nace enfadado, la calma reinicia la ira
  de 30 s; target prioridad 2, radio 25, `persist_time` 5.
  Enderman: nace enfadado, la calma reinicia la ira de 25 s,
  `on_target_acquired` en `components`; target prioridad 2, radio
  25, reselección.
- **Creaking**: si no tiene selectores, añade `nearest_attackable_target`,
  `hurt_by_target` y `on_target_acquired`; `looked_at` pasa a
  `find_players_only: false`.
- **Warden**: quita `vibration_damper`, `suspect_tracking`,
  `investigate_suspicious_location`, `sniff`, `dig` y las condiciones
  de ira; latido fijo en 2.0. Conserva cuerpo a cuerpo, Sonic Boom y
  rugido.

Después de aplicar, el script vuelve a leer el archivo escrito y
comprueba: que siga siendo JSON válido, que ningún selector incluya
al jugador, que los eventos no añadan grupos inexistentes, y que el
ataque principal siga presente.

## Qué NO toca

- `ruby_zombie` y `ruby_creeper`: referencia que funciona, protegidos.
- Fénixia, Wither y Ender Dragon: el script se niega a convertirlos.
- Abeja, lobo y nautilus: retirados del catálogo, se niega a
  convertirlos (para eliminarlos, la auditoría de limpieza).
- No ejecuta `tools/integrar-ruby.js`: lee `catalog-clones` sin
  parchear y pisaría el BP con versiones vanilla.
- No toca RP, recetas, materiales ni scripts.

## Cómo se añade un mob nuevo

1. Clona el mob vanilla a `ruby_<nombre>.json` con el generador
   (`tools/ruby-generator/clone-catalog.js`). Nunca uses
   `tools/integrar-ruby.js` como fuente.
2. Añade **una entrada** en `ruby-combat-rules.json`, en
   `groups.group1.mobs` o `groups.group2.mobs`, con su tipo de ataque.
   Si es pasivo-condicional (luz, oro, mirada, calma), va al Grupo 2
   y necesita una regla en `species_rules`; si no existe, créala
   primero y documéntala ahí.
3. Simula: `.\ruby-auto-combat.ps1 -Mob ruby_<nombre> -DryRun`
4. Aplica: `.\ruby-auto-combat.ps1 -Mob ruby_<nombre> -Apply`
   (guarda un backup `.bak-<fecha>` junto al archivo).
5. Prueba en Minecraft (ver abajo). Si el mob no estaba en el
   catálogo, el script lo trata como Grupo 1 y avisa de que falta
   su entrada: no lo deja sin convertir, pero hay que añadirla.

## Cómo se prueba en Minecraft

- Mundo nuevo, solo el par real activado (BP + RP 1.0.2 o superior;
  si ya importaste esa versión, borra el pack viejo en Ajustes >
  Almacenamiento antes de reimportar, o sube a 1.0.3).
- `/summon orespawn:ruby_<nombre>` junto a un zombie vanilla a
  5 bloques. Debe atacar al zombie, ignorarte a ti y a otros Ruby,
  y no atacar jefes vanilla (Wither / Ender Dragon).
- Araña de día a plena luz; Piglin en el Overworld sin oro cerca;
  Enderman sin que nadie lo mire y pasados 25 s; Creaking con el
  zombie de espaldas (si lo mira, se congela: es su identidad).

## Limitaciones que hay que saber

- La salida es **JSON, no JSONC**: al escribir se pierden los
  comentarios del archivo original. El backup `.bak` guarda el
  original tal cual.
- El script no arregla el RP (animaciones, `scripts.animate`,
  controladores), ni las recetas, ni el `area_attack` de Slime /
  Magma Cube (avisa de ello, hay que revisarlo a mano).
- Creaking tiene salud 1 y sin inmunidad con `/summon`: un golpe de
  un hostil puede matarlo. Eso no lo cambia el automatizador sin
  evidencia en juego.
- Esqueleto: `loot_tables/entities/skeleton_gear.json` no existe en
  el repo; si aparece sin arco, esa es la causa probable, y el
  automatizador no inventa esa tabla.

## Verificado

- `node --check ruby-auto-combat.js`: OK.
- Dry-run `--all` sobre el clon (commit e19bf09): 31 Ruby, 124
  cambios propuestos, 9 avisos (todos legítimos: protegidos,
  retirados, Creaking salud 1, Slime/Magma `area_attack`, y un grupo
  inexistente preexistente en Breeze).
- `--apply` sobre copias en `/tmp` del spider original (pre-v1):
  el archivo resultante es **idéntico** al parche v2 verificado.
  Segunda ejecución sobre el archivo ya parcheado: 0 cambios
  (idempotente). Backups `.bak-<fecha>` creados y JSON revalidado.
- Mob nuevo simulado (stray vanilla con target al jugador):
  dry-run le aplica el filtro Zombie, radio 25, reselección y
  `flee_sun` 2 -> 10.
