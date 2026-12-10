// ruby-auto-combat.js — Orespawn Reborn
// Convierte un mob en Ruby automáticamente: agresión permanente (Grupo 2)
// y luego target de combate con el filtro de referencia de ruby_zombie.
// Uso (desde la raíz del proyecto, en PowerShell):
//   node tools\ruby-auto-combat.js --mob ruby_spider --dry-run
//   node tools\ruby-auto-combat.js --mob ruby_spider --apply
//   node tools\ruby-auto-combat.js --all --dry-run --out tools\ruby-auto-combat-report.json
//
// REGLAS (especificación validada en patches/combat-target/ v1 y
// patches/combat-target-v2/ v2, y en zombie-vs-others.txt):
// - Referencia: ruby_zombie.json / ruby_creeper.json, QUE NO SE TOCAN.
//   El filtro se lee EN VIVO de ruby_zombie.json: 25 familias hostiles
//   en inclusión; excluye jugador, orespawn_ruby_ally, jefes
//   (boss, orespawn_boss, wither, enderdragon) y neutrales/pasivos.
// - NO se reutiliza rubyCombatRules.js tal cual: su HOSTILE_FAMILIES
//   tiene 37 familias e INCLUYE wither, enderdragon, boss y
//   orespawn_boss como objetivos; su applyRubyCombatRules() solo toca
//   components (no component_groups ni events), solo nearest_attackable
//   y hurt_by_target (no nearest_prioritized), y aplica el filtro DOS
//   veces por un bucle duplicado. Aquí se usa el filtro de Zombie.
// - NO se reutiliza patchEngine.js tal cual: su applyPatches() exige
//   que la ruta padre ya exista y solo sabe set/appendUnique/
//   removeValue/delete. Aquí se crean rutas anidadas cuando hace falta
//   y se recorren components, component_groups y events.
// - NO se ejecuta tools/integrar-ruby.js: lee
//   tools/ruby-generator/output/catalog-clones SIN parchear y pisaría
//   el BP. Este script solo toca Orespawn_BP/entities/*.json.
// - Por defecto NO modifica nada: sin --apply solo informa (--dry-run).
//   Con --apply hace backup .bak con fecha antes de escribir.
// - La salida es JSON (no JSONC): al escribir se pierden los
//   comentarios del archivo original. El backup guarda el original.
// - NO toca: ruby_zombie, ruby_creeper (referencia), Fénixia,
//   Wither, Ender Dragon. Se niega a convertir bee/wolf/nautilus
//   (retirados del catálogo).

"use strict";

const fs = require("fs");
const path = require("path");
const { isDeepStrictEqual } = require("node:util");

const TARGET_COMPONENTS = new Set([
  "minecraft:behavior.nearest_attackable_target",
  "minecraft:behavior.nearest_prioritized_attackable_target",
  "minecraft:behavior.hurt_by_target",
]);

// Respaldo si ruby_zombie.json no existe o no se puede leer.
const FALLBACK_INCLUDE = [
  "zombie", "skeleton", "creeper", "spider", "cavespider", "silverfish",
  "endermite", "illager", "blaze", "ghast", "guardian", "magmacube",
  "slime", "phantom", "vex", "warden", "breeze", "hoglin", "zoglin",
  "ravager", "shulker", "witch", "parched", "zombie_nautilus", "creaking",
];
const FALLBACK_EXCLUDE = [
  "player", "orespawn_ruby_ally", "orespawn_boss", "boss", "enderman",
  "piglin", "zombie_pigman", "irongolem", "snowgolem", "villager",
  "wandering_trader", "wolf", "bee", "polar_bear", "dolphin", "goat",
];

const PROTECTED = new Set(["ruby_zombie", "ruby_creeper"]);
const FORBIDDEN = new Set([
  "ruby_wither", "ruby_ender_dragon", "ruby_fenixia",
  "wither", "ender_dragon", "fenixia",
]);
const RETIRED = new Set(["ruby_bee", "ruby_wolf", "ruby_nautilus"]);

// ------------------------------------------------------------------
// Lector JSONC: oficial del proyecto si está, reserva mínima si no.
// En el clon no hay node_modules/jsonc-parser instalado, así que la
// reserva es necesaria; en el PC del usuario, con npm install hecho
// en tools/ruby-generator, se usará el lector oficial.
// ------------------------------------------------------------------
function loadJsoncReader(projectRoot) {
  const candidates = [
    path.join(projectRoot, "tools", "ruby-generator", "engine", "jsoncReader.js"),
    path.join(__dirname, "ruby-generator", "engine", "jsoncReader.js"),
  ];
  for (const candidate of candidates) {
    try {
      const mod = require(candidate);
      if (mod && mod.parseJsonc) return { parse: mod.parseJsonc, name: candidate };
    } catch (e) { /* seguir con la reserva */ }
  }
  return null;
}

function fallbackParse(text) {
  // Reserva mínima: quita comentarios // y /* */ y comas finales.
  // No es un parser nuevo del proyecto: solo para poder informar y
  // validar cuando el lector oficial no está disponible.
  const noComments = text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
  return JSON.parse(noComments.replace(/,\s*([}\]])/g, "$1"));
}

function clone(v) { return JSON.parse(JSON.stringify(v)); }

// ------------------------------------------------------------------
// Filtro de referencia (Zombie), leído en vivo.
// ------------------------------------------------------------------
function buildReferenceFilter(projectRoot, reader) {
  const refPath = path.join(projectRoot, "Orespawn_BP", "entities", "ruby_zombie.json");
  try {
    const text = fs.readFileSync(refPath, "utf8");
    const data = reader ? reader.parse(text) : fallbackParse(text);
    const sel = data?.["minecraft:entity"]?.components?.["minecraft:behavior.nearest_attackable_target"];
    const entry = sel?.entity_types?.[0];
    if (entry && entry.filters && entry.filters.all_of) {
      return { filters: clone(entry.filters), source: "ruby_zombie.json (en vivo)", maxDist: entry.max_dist ?? null };
    }
  } catch (e) { /* caer al respaldo */ }
  const allOf = [
    { any_of: FALLBACK_INCLUDE.map((f) => ({ test: "is_family", subject: "other", value: f })) },
    ...FALLBACK_EXCLUDE.map((f) => ({ test: "is_family", subject: "other", operator: "!=", value: f })),
  ];
  return { filters: { all_of: allOf }, source: "respaldo embebido (ruby_zombie.json no legible)", maxDist: 35 };
}

// ------------------------------------------------------------------
// Utilidades estructurales
// ------------------------------------------------------------------
function walk(node, trail, visit) {
  if (Array.isArray(node)) { node.forEach((it, i) => walk(it, [...trail, i], visit)); return; }
  if (!node || typeof node !== "object") return;
  visit(node, trail);
  for (const [k, v] of Object.entries(node)) walk(v, [...trail, k], visit);
}

function findSelectors(entity) {
  const hits = [];
  walk(entity, [], (node, trail) => {
    for (const key of Object.keys(node)) {
      if (TARGET_COMPONENTS.has(key)) hits.push({ component: key, trail: [...trail, key], value: node[key] });
    }
  });
  return hits;
}

function collectStrings(v, out) {
  if (typeof v === "string") { out.push(v); return; }
  if (Array.isArray(v)) { v.forEach((i) => collectStrings(i, out)); return; }
  if (v && typeof v === "object") Object.values(v).forEach((i) => collectStrings(i, out));
}

function containsBrightnessSensor(node) {
  let found = false;
  walk(node, [], (n) => {
    if (n && typeof n === "object" && n.test === "is_brightness") found = true;
  });
  return found;
}

function addGroups(eventObj, groups) {
  eventObj.add = eventObj.add || {};
  eventObj.add.component_groups = eventObj.add.component_groups || [];
  let changed = false;
  for (const g of groups) {
    if (!eventObj.add.component_groups.includes(g)) { eventObj.add.component_groups.push(g); changed = true; }
  }
  return changed;
}
function addRemoveGroups(eventObj, groups) {
  eventObj.remove = eventObj.remove || {};
  eventObj.remove.component_groups = eventObj.remove.component_groups || [];
  let changed = false;
  for (const g of groups) {
    if (!eventObj.remove.component_groups.includes(g)) { eventObj.remove.component_groups.push(g); changed = true; }
  }
  return changed;
}
function removeGroups(eventObj, groups) {
  if (!eventObj.remove) return false;
  if (!Array.isArray(eventObj.remove.component_groups)) return false;
  const before = eventObj.remove.component_groups.length;
  eventObj.remove.component_groups = eventObj.remove.component_groups.filter((g) => !groups.includes(g));
  return eventObj.remove.component_groups.length !== before;
}
function removeFromAddGroups(eventObj, groups) {
  if (!eventObj.add || !Array.isArray(eventObj.add.component_groups)) return false;
  const before = eventObj.add.component_groups.length;
  eventObj.add.component_groups = eventObj.add.component_groups.filter((g) => !groups.includes(g));
  return eventObj.add.component_groups.length !== before;
}

// Aplica el filtro de referencia a UN selector, conservando max_dist.
// Devuelve true si cambió algo.
function applyFilterToSelector(sel, ref, opts = {}) {
  const changes = [];
  const oldEntries = Array.isArray(sel.entity_types) ? sel.entity_types : [];
  const oldMaxDist = oldEntries.length ? oldEntries[0].max_dist : undefined;
  const entry = { filters: clone(ref.filters) };
  // max_dist solo tiene sentido en los selectores de ataque, no en
  // hurt_by_target. opts.maxDist solo se pasa para target selectors.
  if (opts.maxDist !== undefined && !opts.isHurt) entry.max_dist = opts.maxDist;
  else if (oldMaxDist !== undefined) entry.max_dist = oldMaxDist;
  if (!isDeepStrictEqual(oldEntries, [entry])) {
    sel.entity_types = [entry];
    changes.push(`filtro -> referencia Zombie (${oldEntries.length} entrada(s) antes)`);
  }
  return changes;
}

// Normaliza un selector: prioridad, radio, reselección, persistencia.
function normalizeSelector(sel, kind, opts = {}) {
  const changes = [];
  const isHurt = sel && opts.isHurt;
  if (!isHurt) {
    if (opts.priority !== undefined && sel.priority !== opts.priority) { sel.priority = opts.priority; changes.push(`priority -> ${opts.priority}`); }
    if (opts.withinRadius !== undefined && sel.within_radius !== opts.withinRadius) { sel.within_radius = opts.withinRadius; changes.push(`within_radius -> ${opts.withinRadius}`); }
    if (opts.reselect && sel.reselect_targets !== true) { sel.reselect_targets = true; changes.push("reselect_targets -> true"); }
    if (opts.persist !== undefined && sel.persist_time !== opts.persist) { sel.persist_time = opts.persist; changes.push(`persist_time -> ${opts.persist}`); }
  }
  return changes;
}

// Aplica el filtro a TODOS los selectores del mob (components, grupos, eventos).
function applyTargetEverywhere(entity, ref, changes, opts = {}) {
  for (const hit of findSelectors(entity)) {
    const sel = hit.value;
    if (!sel || typeof sel !== "object") continue;
    const isHurt = hit.component === "minecraft:behavior.hurt_by_target";
    const loc = hit.trail.join(".");
    changes.push(...applyFilterToSelector(sel, ref, { ...opts, isHurt }).map((c) => `${hit.component} (${loc}): ${c}`));
    const norm = normalizeSelector(sel, hit.component, {
      isHurt,
      priority: isHurt ? undefined : (opts.priority ?? 2),
      withinRadius: isHurt ? undefined : (opts.withinRadius ?? 25),
      reselect: !isHurt && (opts.reselect ?? true),
      persist: opts.persist,
    });
    changes.push(...norm.map((c) => `${hit.component} (${loc}): ${c}`));
    if (isHurt && sel.priority === undefined) { sel.priority = 1; changes.push(`${hit.component} (${loc}): priority -> 1`); }
  }
}

// ------------------------------------------------------------------
// Reglas por especie (v1 + v2, codificadas, no copiadas a mano)
// ------------------------------------------------------------------
function ruleSpider(entity, changes, isCave) {
  const groups = entity.component_groups || {};
  // 1) Quitar sensores de luz en CUALQUIER grupo (v1 quitó solo el de
  //    neutral; v2 encontró el que quedaba en hostile).
  for (const [gName, g] of Object.entries(groups)) {
    if (g && typeof g === "object" && g["minecraft:environment_sensor"] && containsBrightnessSensor(g["minecraft:environment_sensor"])) {
      delete g["minecraft:environment_sensor"];
      changes.push(`${gName}: eliminado environment_sensor de luz (is_brightness)`);
    }
  }
  const hostile = groups["minecraft:spider_hostile"];
  const angry = groups["minecraft:spider_angry"];
  // 2) Si leap/melee solo viven en angry, copiarlos a hostile.
  if (hostile && angry) {
    for (const atk of ["minecraft:behavior.leap_at_target", "minecraft:behavior.melee_box_attack"]) {
      if (angry[atk] && !hostile[atk]) { hostile[atk] = clone(angry[atk]); changes.push(`spider_hostile: copiado ${atk} desde spider_angry`); }
    }
  }
  // 3) Spawn siempre hostil. Cave spider: secuencia hostile+angry
  //    para no perder el veneno (solo se añade en esos eventos).
  const events = entity.events || (entity.events = {});
  const newSpawn = isCave
    ? { sequence: [{ trigger: "minecraft:become_hostile" }, { trigger: "minecraft:become_angry" }] }
    : { add: { component_groups: ["minecraft:spider_hostile"] } };
  if (!isDeepStrictEqual(events["minecraft:entity_spawned"], newSpawn)) {
    events["minecraft:entity_spawned"] = newSpawn;
    changes.push(isCave
      ? "entity_spawned: secuencia become_hostile + become_angry (conserva veneno)"
      : "entity_spawned: añade siempre minecraft:spider_hostile");
  }
  // 4) Red de seguridad: que la calma/neutral vuelvan a hostile.
  //    Solo se informa si algo cambia de verdad (idempotente).
  for (const evName of ["minecraft:become_neutral", "minecraft:become_calm", "minecraft:on_calm"]) {
    const ev = events[evName];
    if (!ev || typeof ev !== "object") continue;
    let changed = false;
    changed = removeFromAddGroups(ev, ["minecraft:spider_neutral"]) || changed;
    changed = addGroups(ev, ["minecraft:spider_hostile"]) || changed;
    changed = removeGroups(ev, ["minecraft:spider_hostile"]) || changed;
    // become_neutral debe QUITAR el grupo neutral (si no, neutral y
    // hostile quedarían activos a la vez). become_calm no lo toca.
    if (evName === "minecraft:become_neutral") changed = addRemoveGroups(ev, ["minecraft:spider_neutral"]) || changed;
    if (changed) changes.push(`${evName}: vuelve a añadir spider_hostile`);
  }
}

function rulePiglin(entity, changes, isBrute) {
  const comp = entity.components || {};
  for (const k of ["minecraft:admire_item", "minecraft:behavior.admire_item", "minecraft:behavior.barter", "minecraft:behavior.avoid_mob_type"]) {
    if (comp[k] !== undefined) { delete comp[k]; changes.push(`components: eliminado ${k}`); }
  }
  const groups = entity.component_groups || {};
  if (groups.piglin_adult) {
    for (const k of ["minecraft:barter", "minecraft:block_sensor"]) {
      if (groups.piglin_adult[k] !== undefined) { delete groups.piglin_adult[k]; changes.push(`piglin_adult: eliminado ${k}`); }
    }
  }
  // Quitar filtros de la ira (pueden impedir que se aplique).
  for (const g of Object.values(groups)) {
    if (g && g["minecraft:angry"] && g["minecraft:angry"].filters !== undefined) {
      delete g["minecraft:angry"].filters;
      changes.push("minecraft:angry: eliminados filters (la ira se aplica mientras el grupo está presente)");
    }
  }
  const events = entity.events || (entity.events = {});
  // Spawn: sin zombificación, sin cooldown, nace enfadado.
  // Solo eventos con add directo (spawn_adult_*, spawn_baby, y el
  // entity_spawned del Brute). El entity_spawned del Piglin es un
  // randomize (bebé/adulto) y NO se le añade angry aquí: lo añaden
  // los eventos spawn_adult_*/spawn_baby a los que dispara.
  for (const [evName, ev] of Object.entries(events)) {
    if (!ev || typeof ev !== "object") continue;
    if (!evName.startsWith("spawn_adult") && evName !== "spawn_baby") {
      if (!(evName === "minecraft:entity_spawned" && isBrute && ev.add)) continue;
    }
    if (ev.randomize) continue;
    let changed = false;
    changed = removeFromAddGroups(ev, ["zombification_sensor", "attack_cooldown", "interactable_piglin"]) || changed;
    changed = addGroups(ev, ["angry"]) || changed;
    if (changed) changes.push(`${evName}: sin zombification_sensor/attack_cooldown, añade angry`);
  }
  // Calma: secuencia quitar angry y volver a añadirlo (reinicia 30 s).
  if (events.become_calm_event) {
    const newCalm = {
      sequence: [
        { remove: { component_groups: ["angry"] } },
        { add: { component_groups: ["angry", "alert_for_attack_targets"] }, remove: { component_groups: ["take_target_as_response_to_block_break", "attack_cooldown"] } },
      ],
    };
    if (!isDeepStrictEqual(events.become_calm_event, newCalm)) {
      events.become_calm_event = newCalm;
      changes.push("become_calm_event: secuencia quitar angry y volver a añadirlo (reinicia ira 30 s)");
    }
  }
  if (events.important_block_destroyed_event) {
    const newBlock = { add: { component_groups: ["alert_for_attack_targets"] } };
    if (!isDeepStrictEqual(events.important_block_destroyed_event, newBlock)) {
      events.important_block_destroyed_event = newBlock;
      changes.push("important_block_destroyed_event: solo mantiene alert (romper bloques no cambia el target)");
    }
  }
}

function ruleEnderman(entity, changes) {
  const events = entity.events || (entity.events = {});
  const comp = entity.components || {};
  // on_target_acquired: de enderman_calm (que no se añade al aparecer)
  // a components, siempre activo mientras está enfadado.
  const calmGroup = entity.component_groups?.["minecraft:enderman_calm"];
  if (calmGroup && calmGroup["minecraft:on_target_acquired"] && !comp["minecraft:on_target_acquired"]) {
    comp["minecraft:on_target_acquired"] = clone(calmGroup["minecraft:on_target_acquired"]);
    changes.push("on_target_acquired: movido de enderman_calm a components");
  }
  if (events["minecraft:entity_spawned"]) {
    let changed = false;
    changed = removeFromAddGroups(events["minecraft:entity_spawned"], ["minecraft:enderman_calm"]) || changed;
    changed = addGroups(events["minecraft:entity_spawned"], ["minecraft:enderman_angry"]) || changed;
    if (changed) changes.push("entity_spawned: añade enderman_angry, no enderman_calm");
  }
  if (events["minecraft:on_calm"]) {
    const newCalm = {
      sequence: [
        { remove: { component_groups: ["minecraft:enderman_angry"] } },
        { add: { component_groups: ["minecraft:enderman_angry"] }, remove: { component_groups: ["minecraft:enderman_calm"] } },
      ],
    };
    if (!isDeepStrictEqual(events["minecraft:on_calm"], newCalm)) {
      events["minecraft:on_calm"] = newCalm;
      changes.push("on_calm: secuencia quitar y volver a añadir enderman_angry (reinicia ira 25 s)");
    }
  }
}

function ruleCreaking(entity, ref, changes) {
  const comp = entity.components || {};
  if (!comp["minecraft:behavior.nearest_attackable_target"]) {
    comp["minecraft:behavior.nearest_attackable_target"] = {
      priority: 2, within_radius: 25, reselect_targets: true, must_see: true,
      entity_types: [{ filters: clone(ref.filters) }],
    };
    changes.push("components: AÑADIDO nearest_attackable_target (antes 0 selectores)");
  }
  if (!comp["minecraft:behavior.hurt_by_target"]) {
    comp["minecraft:behavior.hurt_by_target"] = { priority: 1, entity_types: [{ filters: clone(ref.filters) }] };
    changes.push("components: AÑADIDO hurt_by_target");
  }
  if (!comp["minecraft:on_target_acquired"]) {
    comp["minecraft:on_target_acquired"] = { event: "minecraft:become_hostile", target: "self" };
    changes.push("components: AÑADIDO on_target_acquired -> minecraft:become_hostile");
  }
  for (const g of Object.values(entity.component_groups || {})) {
    if (g && g["minecraft:looked_at"] && g["minecraft:looked_at"].find_players_only === true) {
      g["minecraft:looked_at"].find_players_only = false;
      changes.push("looked_at: find_players_only true -> false");
    }
  }
}

function ruleWarden(entity, ref, changes) {
  const comp = entity.components || {};
  for (const k of ["minecraft:vibration_damper", "minecraft:suspect_tracking", "minecraft:behavior.investigate_suspicious_location", "minecraft:behavior.sniff", "minecraft:behavior.dig"]) {
    if (comp[k] !== undefined) { delete comp[k]; changes.push(`components: eliminado ${k}`); }
  }
  if (comp["minecraft:ambient_sound_interval"]?.event_names) {
    delete comp["minecraft:ambient_sound_interval"].event_names;
    changes.push("ambient_sound_interval: quitadas las condiciones query.anger_level");
  }
  if (comp["minecraft:heartbeat"] && comp["minecraft:heartbeat"].interval !== 2.0) {
    comp["minecraft:heartbeat"].interval = 2.0;
    changes.push("heartbeat: intervalo fijo 2.0 (sin fórmula de ira)");
  }
  // Conservar melee / sonic_boom / roar: se comprueba en validación.
}

function ruleSkeleton(entity, changes) {
  const comp = entity.components || {};
  const flee = comp["minecraft:behavior.flee_sun"];
  if (flee && flee.priority !== 10) { flee.priority = 10; changes.push("behavior.flee_sun: priority 2 -> 10 (ya no compite con el target; no se elimina porque burns_in_daylight)"); }
}

// ------------------------------------------------------------------
// Validación después de aplicar
// ------------------------------------------------------------------
function validate(entity, fileName) {
  const warnings = [];
  const id = entity?.description?.identifier || "";
  if (!id.startsWith("orespawn:ruby_")) warnings.push(`identifier no es orespawn:ruby_*: ${id}`);
  const hits = findSelectors(entity);
  if (hits.length === 0) warnings.push("sin ningún selector de target");
  for (const hit of hits) {
    const strings = [];
    collectStrings(hit.value?.entity_types, strings);
    const anyOf = hit.value?.entity_types?.[0]?.filters?.all_of?.[0]?.any_of || [];
    if (anyOf.some((f) => f.value === "player" && !f.operator)) warnings.push(`${hit.component}: incluye al jugador en any_of`);
    if (!hit.value?.entity_types?.length) warnings.push(`${hit.component}: sin entity_types`);
  }
  // Eventos que referencian grupos inexistentes.
  const defined = new Set(Object.keys(entity.component_groups || {}));
  for (const [evName, ev] of Object.entries(entity.events || {})) {
    // Solo importan las referencias ADD: quitar un grupo inexistente
    // es inocuo (los parches v1/v2 quitan attack_cooldown, que no es
    // un component_group). Se revisa ev.add, no ev.remove.
    const addGroupsList = ev?.add?.component_groups;
    if (Array.isArray(addGroupsList)) {
      for (const g of addGroupsList) if (!defined.has(g)) warnings.push(`evento ${evName}: añade el grupo inexistente ${g}`);
    }
    if (ev && typeof ev === "object" && Array.isArray(ev.sequence)) {
      for (const step of ev.sequence) {
        const adds = step?.add?.component_groups;
        if (Array.isArray(adds)) for (const g of adds) if (!defined.has(g)) warnings.push(`evento ${evName}: añade el grupo inexistente ${g}`);
      }
    }
  }
  // Ataque principal presente (melee / ranged / sonic / explode / summon).
  const allText = JSON.stringify(entity);
  if (!/attack|shoot|explode|sonic|summon|spike|charge|sweep/.test(allText)) warnings.push("no se detecta ataque principal (melee/ranged/sonic/explode/summon/shoot)");
  return warnings;
}

// ------------------------------------------------------------------
// Proceso por mob
// ------------------------------------------------------------------
function processMob(filePath, rules, ref, reader, opts) {
  const name = path.basename(filePath, ".json");
  const result = { file: path.basename(filePath), name, changes: [], warnings: [], skipped: false, applied: false };
  if (PROTECTED.has(name)) { result.skipped = true; result.warnings.push("Protegido (referencia que funciona): no se toca."); return result; }
  if (FORBIDDEN.has(name)) { result.skipped = true; result.warnings.push("Prohibido por decisión del proyecto (Wither / Ender Dragon / Fénixia)."); return result; }
  if (RETIRED.has(name)) { result.skipped = true; result.warnings.push("Retirado del catálogo (bee/wolf/nautilus): no se convierte."); return result; }

  const text = fs.readFileSync(filePath, "utf8");
  const data = reader ? reader.parse(text) : fallbackParse(text);
  const entity = data["minecraft:entity"];
  if (!entity) throw new Error(`${name}: falta minecraft:entity`);

  // ¿Qué grupo es? Por config, por nombre en el catálogo.
  const key = name.replace(/^ruby_/, "");
  let group = null; let entry = null;
  for (const [gName, g] of Object.entries(rules.groups || {})) {
    if (g.mobs && g.mobs[key]) { group = gName; entry = g.mobs[key]; break; }
  }
  if (!group) {
    // Mob nuevo sin entrada en el catálogo: Grupo 1 por defecto, con aviso.
    group = "group1";
    result.warnings.push(`Sin entrada en ruby-combat-rules.json: se trata como Grupo 1 (solo target). Añade su entrada al catálogo.`);
  }
  result.group = group;

  const changes = result.changes;
  // Grupo 2 / especial: agresión permanente PRIMERO, luego target.
  if (key === "spider" || key === "cave_spider") ruleSpider(entity, changes, key === "cave_spider");
  if (key === "piglin" || key === "piglin_brute") {
    rulePiglin(entity, changes, key === "piglin_brute");
    applyTargetEverywhere(entity, ref, changes, { priority: 2, withinRadius: 25, persist: 5, maxDist: 25 });
  } else if (key === "enderman") {
    ruleEnderman(entity, changes);
    applyTargetEverywhere(entity, ref, changes, { priority: 2, withinRadius: 25, reselect: true });
  } else if (key === "creaking") {
    ruleCreaking(entity, ref, changes);
    applyTargetEverywhere(entity, ref, changes, { priority: 2, withinRadius: 25, reselect: true });
  } else if (key === "warden") {
    ruleWarden(entity, ref, changes);
    applyTargetEverywhere(entity, ref, changes, { priority: 2, withinRadius: 25, reselect: true });
  } else {
    // Grupo 1: SOLO target.
    applyTargetEverywhere(entity, ref, changes, { priority: 2, withinRadius: 25, reselect: true });
  }
  if (key === "skeleton") ruleSkeleton(entity, changes);
  if ((entry?.overrides || []).includes("flee_sun_priority_10")) ruleSkeleton(entity, changes);
  if (entry?.warning) result.warnings.push(`Aviso del catálogo: ${entry.warning}`);

  // Validación (sobre el documento ya transformado, en memoria).
  const outText = JSON.stringify(data, null, 2) + "\n";
  const reparsed = reader ? reader.parse(outText) : fallbackParse(outText);
  result.warnings.push(...validate(reparsed["minecraft:entity"], name));
  result.newText = outText;
  result.originalText = text;
  return result;
}

// ------------------------------------------------------------------
// CLI
// ------------------------------------------------------------------
function parseArgs(argv) {
  const args = { mob: null, all: false, dryRun: true, apply: false, out: null, root: null, rules: null, backupDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mob") args.mob = argv[++i];
    else if (a === "--all") args.all = true;
    else if (a === "--dry-run") { args.dryRun = true; args.apply = false; }
    else if (a === "--apply") { args.apply = true; args.dryRun = false; }
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--root") args.root = argv[++i];
    else if (a === "--rules") args.rules = argv[++i];
    else if (a === "--backup-dir") args.backupDir = argv[++i];
    else if (a === "--help" || a === "-h") args.help = true;
  }
  return args;
}

function findProjectRoot(args) {
  if (args.root) return path.resolve(args.root);
  if (process.env.ORESPAWN_ROOT) return path.resolve(process.env.ORESPAWN_ROOT);
  // automation/ vive en la raíz del proyecto (o en tools/): subir hasta
  // encontrar Orespawn_BP.
  let dir = __dirname;
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(dir, "Orespawn_BP", "entities"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.mob && !args.all)) {
    console.log([
      "ruby-auto-combat.js — convierte un mob en Ruby (target + agresión).",
      "",
      "  node ruby-auto-combat.js --mob ruby_spider --dry-run   (solo informa, no toca nada)",
      "  node ruby-auto-combat.js --mob ruby_spider --apply     (backup .bak + escribe)",
      "  node ruby-auto-combat.js --all --dry-run --out report.json",
      "",
      "Opciones: --root <carpeta del proyecto>  --rules <ruby-combat-rules.json>",
      "          --backup-dir <carpeta>  --dry-run (por defecto)  --apply",
      "No toca ruby_zombie / ruby_creeper, ni Fénixia, Wither o Ender Dragon.",
      "No ejecuta tools/integrar-ruby.js.",
    ].join("\n"));
    process.exit(args.help ? 0 : 1);
  }

  const projectRoot = findProjectRoot(args);
  const entitiesDir = path.join(projectRoot, "Orespawn_BP", "entities");
  if (!fs.existsSync(entitiesDir)) {
    console.error(`No encuentro Orespawn_BP/entities en: ${projectRoot}`);
    console.error("Usa --root C:\\Users\\Crist\\Documents\\MinecraftProjects\\OrespawnReborn");
    process.exit(1);
  }
  const reader = loadJsoncReader(projectRoot);
  console.log(`Lector JSONC: ${reader ? reader.name : "reserva (jsonc-parser no encontrado)"}`);
  console.log(`Raíz del proyecto: ${projectRoot}`);

  const rulesPath = args.rules
    ? path.resolve(args.rules)
    : path.join(__dirname, "ruby-combat-rules.json");
  let rules = { groups: {} };
  if (fs.existsSync(rulesPath)) rules = JSON.parse(fs.readFileSync(rulesPath, "utf8"));
  else console.log(`Aviso: no existe ${rulesPath}; se usa Grupo 1 por defecto para todos.`);

  const ref = buildReferenceFilter(projectRoot, reader);
  console.log(`Filtro de referencia: ${ref.source}`);

  let files;
  if (args.all) {
    files = fs.readdirSync(entitiesDir).filter((f) => /^ruby_.*\.json$/i.test(f)).sort()
      .map((f) => path.join(entitiesDir, f));
  } else {
    const mob = args.mob.startsWith("ruby_") ? args.mob : `ruby_${args.mob}`;
    files = [path.join(entitiesDir, `${mob}.json`)];
  }
  const report = { generatedAt: new Date().toISOString(), projectRoot, reference: ref.source, mode: args.apply ? "apply" : "dry-run", mobs: [] };

  for (const file of files) {
    if (!fs.existsSync(file)) { console.log(`- ${path.basename(file)}: NO EXISTE, se salta.`); report.mobs.push({ file: path.basename(file), error: "no existe" }); continue; }
    let result;
    try { result = processMob(file, rules, ref, reader, args); }
    catch (e) { console.log(`- ${path.basename(file)}: ERROR ${e.message}`); report.mobs.push({ file: path.basename(file), error: e.message }); continue; }
    report.mobs.push({ file: result.file, name: result.name, group: result.group, changes: result.changes, warnings: result.warnings, skipped: result.skipped, applied: false });
    console.log(`\n- ${result.name} [${result.group || "-"}]: ${result.changes.length} cambio(s), ${result.warnings.length} aviso(s)${result.skipped ? " [SALTADO]" : ""}`);
    for (const c of result.changes) console.log(`    • ${c}`);
    for (const w of result.warnings) console.log(`    ! ${w}`);

    if (args.apply && !result.skipped && result.changes.length > 0) {
      const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
      const backupDir = args.backupDir ? path.resolve(args.backupDir) : path.dirname(file);
      fs.mkdirSync(backupDir, { recursive: true });
      const backupPath = path.join(backupDir, `${path.basename(file)}.bak-${stamp}`);
      fs.writeFileSync(backupPath, result.originalText, "utf8");
      fs.writeFileSync(file, result.newText, "utf8");
      // Revalidar lo escrito.
      const written = fs.readFileSync(file, "utf8");
      if (reader) reader.parse(written); else fallbackParse(written);
      report.mobs[report.mobs.length - 1].applied = true;
      report.mobs[report.mobs.length - 1].backup = backupPath;
      console.log(`    -> APLICADO. Backup: ${backupPath}`);
    } else if (args.apply) {
      console.log("    -> Sin cambios que aplicar.");
    }
  }

  if (args.out) {
    fs.writeFileSync(path.resolve(args.out), JSON.stringify(report, null, 2), "utf8");
    console.log(`\nInforme guardado en: ${args.out}`);
  }
  const withWarnings = report.mobs.filter((m) => m.warnings && m.warnings.length > 0).length;
  console.log(`\nResumen: ${report.mobs.length} mob(s), ${withWarnings} con avisos. Modo: ${report.mode}.`);
  if (!args.apply) console.log("Modo dry-run: no se modificó ningún archivo. Usa --apply para escribir (con backup).");
}

if (require.main === module) main();

module.exports = { processMob, buildReferenceFilter, findSelectors, FALLBACK_INCLUDE, FALLBACK_EXCLUDE };
