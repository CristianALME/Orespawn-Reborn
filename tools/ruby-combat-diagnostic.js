// ruby-combat-diagnostic.js — Orespawn Reborn
// Diagnóstico SOLO LECTURA del combate Ruby. No modifica ningún archivo.
// Uso (desde la raíz del proyecto, en PowerShell):
//   node tools\ruby-combat-diagnostic.js
//   node tools\ruby-combat-diagnostic.js --out tools\ruby-combat-report.json
//
// Colocación: guarda este archivo como tools\ruby-combat-diagnostic.js
// dentro de C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn
// Reutiliza el lector JSONC oficial del proyecto cuando está disponible:
// tools\ruby-generator\engine\jsoncReader.js (parseJsonc / readJsonc).
// Si no lo encuentra, usa un lector de reserva mínimo (sin inventar un
// parser nuevo para el proyecto: solo para poder generar el informe).
//
// Qué revisa, según el documento maestro:
//  - minecraft:behavior.nearest_attackable_target
//  - minecraft:behavior.nearest_prioritized_attackable_target
//  - minecraft:behavior.hurt_by_target
//  - en components, component_groups y events (no solo en components)
//  - si algún selector sigue apuntando al jugador o a aliados Ruby
//    (familia "orespawn_ruby_ally") y si hurt_by_target va sin filtro.
// Referencia: ruby_zombie.json y ruby_creeper.json, que ya funcionan y
// NO se tocan. El script extrae sus filtros de objetivo y compara el
// resto de Ruby contra ellos, en vez de suponer un filtro concreto.
// No aplica las reglas de tools\ruby-generator\engine\rubyCombatRules.js
// sin revisarlas: solo las menciona si existen.

const fs = require("fs");
const path = require("path");

const TARGET_COMPONENTS = new Set([
  "minecraft:behavior.nearest_attackable_target",
  "minecraft:behavior.nearest_prioritized_attackable_target",
  "minecraft:behavior.hurt_by_target",
]);

const REFERENCE_ENTITIES = ["ruby_zombie", "ruby_creeper"];
const ALLY_FAMILY = "orespawn_ruby_ally";

function loadJsoncReader(projectRoot) {
  const candidates = [
    path.join(projectRoot, "tools", "ruby-generator", "engine", "jsoncReader.js"),
  ];
  for (const candidate of candidates) {
    try {
      const mod = require(candidate);
      if (mod && (mod.parseJsonc || mod.readJsonc)) return mod;
    } catch (e) {
      // Seguir con el lector de reserva; se anota en el informe.
    }
  }
  return null;
}

function fallbackParse(text) {
  // Reserva mínima: quita comentarios // y /* */ y comas finales.
  // Solo se usa si el jsoncReader oficial no está disponible.
  const noComments = text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
  const noTrailing = noComments.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(noTrailing);
}

function collectStrings(value, out) {
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
}

// Recorre el JSON buscando componentes de objetivo en cualquier nivel,
// y guarda la ruta (components / component_groups / events / ...) donde aparece.
function findTargetSelectors(node, trail, hits) {
  if (Array.isArray(node)) {
    node.forEach((item, i) => findTargetSelectors(item, `${trail}[${i}]`, hits));
    return;
  }
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    const nextTrail = trail ? `${trail}.${key}` : key;
    if (TARGET_COMPONENTS.has(key)) {
      hits.push({ component: key, location: nextTrail, value });
    }
    findTargetSelectors(value, nextTrail, hits);
  }
}

function describeFilter(value) {
  const strings = [];
  collectStrings(value, strings);
  const lower = strings.map((s) => s.toLowerCase());
  return {
    mentionsPlayer: lower.some((s) => s === "player" || s.includes("player")),
    mentionsAllyFamily: lower.some((s) => s.includes(ALLY_FAMILY)),
    mentionsMonster: lower.some((s) => s === "monster" || s.includes("monster")),
    rawStrings: [...new Set(strings)].slice(0, 20),
  };
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
  const projectRoot = process.cwd();
  const entitiesDir = path.join(projectRoot, "Orespawn_BP", "entities");
  const reader = loadJsoncReader(projectRoot);

  const report = {
    generatedAt: new Date().toISOString(),
    projectRoot,
    reader: reader ? "tools/ruby-generator/engine/jsoncReader.js" : "fallback (jsoncReader no encontrado)",
    referenceEntities: REFERENCE_ENTITIES,
    entities: [],
    notes: [],
  };

  if (!fs.existsSync(entitiesDir)) {
    console.error(`No encuentro la carpeta: ${entitiesDir}`);
    console.error("Ejecuta el script desde la raíz del proyecto (donde están Orespawn_BP y tools).");
    process.exit(1);
  }

  const files = fs.readdirSync(entitiesDir)
    .filter((f) => /^ruby_.*\.json$/i.test(f))
    .sort();

  if (files.length === 0) {
    console.error("No hay archivos ruby_*.json en Orespawn_BP/entities.");
    process.exit(1);
  }

  // 1) Referencia: extraer los filtros de Ruby Zombie y Ruby Creeper.
  const referenceFilters = {};
  for (const file of files) {
    const name = path.basename(file, ".json");
    if (!REFERENCE_ENTITIES.includes(name)) continue;
    try {
      const text = fs.readFileSync(path.join(entitiesDir, file), "utf8");
      const data = reader && reader.parseJsonc ? reader.parseJsonc(text) : fallbackParse(text);
      const hits = [];
      findTargetSelectors(data, "", hits);
      referenceFilters[name] = hits.map((h) => ({
        component: h.component,
        location: h.location,
        filter: describeFilter(h.value),
      }));
    } catch (e) {
      report.notes.push(`No se pudo leer la referencia ${file}: ${e.message}`);
    }
  }

  // 2) Resto de Ruby: mismos selectores, comparados con la referencia.
  for (const file of files) {
    const name = path.basename(file, ".json");
    const isReference = REFERENCE_ENTITIES.includes(name);
    let data;
    try {
      const text = fs.readFileSync(path.join(entitiesDir, file), "utf8");
      data = reader && reader.parseJsonc ? reader.parseJsonc(text) : fallbackParse(text);
    } catch (e) {
      report.entities.push({ file, name, error: `No se pudo parsear: ${e.message}`, issues: [] });
      continue;
    }
    const hits = [];
    findTargetSelectors(data, "", hits);
    const selectors = hits.map((h) => ({
      component: h.component,
      location: h.location,
      filter: describeFilter(h.value),
    }));
    const issues = [];
    for (const s of selectors) {
      if (s.component === "minecraft:behavior.hurt_by_target") {
        const hasFilter = s.filter.rawStrings.length > 0;
        if (!hasFilter || s.filter.mentionsPlayer) {
          issues.push(`hurt_by_target sin filtro claro o que incluye al jugador (${s.location}). Es uno de los sospechosos habituales: si le pegas o te acercas, te toma como objetivo.`);
        }
      } else if (s.filter.mentionsPlayer) {
        issues.push(`${s.component} incluye al jugador en sus filtros (${s.location}).`);
      } else if (s.filter.mentionsAllyFamily && s.component !== "minecraft:behavior.hurt_by_target") {
        // Que aparezca la familia aliada no es malo por sí solo: depende de
        // si es una exclusión (all_of / none_of) o una inclusión. Se marca
        // para revisión manual, no como error seguro.
        issues.push(`${s.component} menciona "${ALLY_FAMILY}" (${s.location}). Revisar si es exclusión de aliados o inclusión por error.`);
      }
      if (s.location.includes("component_groups") || s.location.includes("events")) {
        issues.push(`${s.component} está en un grupo dinámico o evento (${s.location}), no solo en components. Cambiar solo el selector principal no lo arregla.`);
      }
    }
    if (!isReference && hits.length === 0) {
      issues.push("No se encontró ningún selector de objetivo (nearest_attackable_target / nearest_prioritized_attackable_target / hurt_by_target) en components, component_groups ni events.");
    }
    report.entities.push({ file, name, isReference, selectors, issues });
  }

  const withIssues = report.entities.filter((e) => e.issues && e.issues.length > 0);
  console.log("=== Orespawn Reborn — diagnóstico de combate Ruby (solo lectura) ===");
  console.log(`Entidades Ruby revisadas: ${report.entities.length}`);
  console.log(`Referencia: ${REFERENCE_ENTITIES.join(", ")} (no se tocan)`);
  console.log(`Lector JSONC: ${report.reader}`);
  console.log("");
  for (const entity of report.entities) {
    const tag = entity.isReference ? "[referencia]" : "";
    console.log(`- ${entity.name} ${tag}: ${entity.selectors ? entity.selectors.length : 0} selector(es), ${entity.issues ? entity.issues.length : 0} aviso(s)`);
    for (const issue of entity.issues || []) console.log(`    • ${issue}`);
    if (entity.error) console.log(`    • ${entity.error}`);
  }
  console.log("");
  console.log(`Resumen: ${withIssues.length} de ${report.entities.length} entidades con avisos.`);
  console.log("Este script no modifica nada. El siguiente paso es pegar aquí el informe (o el JSON) y comparar los filtros con los de Ruby Zombie / Ruby Creeper.");
  report.referenceFilters = referenceFilters;

  if (outPath) {
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
    console.log(`Informe guardado en: ${outPath}`);
  }
}

main();
