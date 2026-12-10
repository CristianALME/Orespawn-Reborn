"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseJsonc } = require("./engine/jsoncReader");

const ROOT = path.resolve(__dirname, "..", "..");
const BP = path.join(ROOT, "Orespawn_BP", "entities");
const VANILLA = String.raw`C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\behavior_pack\entities`;
const REPORT_DIR = path.join(__dirname, "reports");
const REPORT = path.join(REPORT_DIR, "ruby-target-comparison.json");

const MOBS = [
  "bee", "blaze", "breeze", "cave_spider", "creaking",
  "elder_guardian", "enderman", "endermite", "evocation_illager",
  "ghast", "guardian", "hoglin", "magma_cube", "nautilus",
  "phantom", "piglin", "piglin_brute", "pillager", "ravager",
  "shulker", "silverfish", "skeleton", "slime", "spider",
  "vex", "vindicator", "witch", "wolf"
];

const TARGETS = new Set([
  "minecraft:behavior.nearest_attackable_target",
  "minecraft:behavior.nearest_prioritized_attackable_target",
  "minecraft:behavior.hurt_by_target"
]);

function read(file) {
  return parseJsonc(fs.readFileSync(file, "utf8"), file);
}

function findFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory()
      ? findFiles(file)
      : entry.isFile() && file.endsWith(".json") ? [file] : [];
  });
}

function getEntity(doc) {
  return doc["minecraft:entity"] || doc;
}

function collect(entity) {
  const result = {
    identifier: entity.description?.identifier,
    families: entity.components?.["minecraft:type_family"]?.family || [],
    targets: [],
    attacks: [],
    events: []
  };

  function walk(value, location) {
    if (!value || typeof value !== "object") return;

    for (const [key, child] of Object.entries(value)) {
      const current = `${location}.${key}`;

      if (TARGETS.has(key)) {
        result.targets.push({ location, component: key, value: child });
      }

      if (
        key === "minecraft:attack" ||
        key === "minecraft:shooter" ||
        (/^minecraft:behavior\./.test(key) && /(attack|shoot|charge|swoop)/.test(key))
      ) {
        result.attacks.push({ location, component: key });
      }

      walk(child, current);
    }
  }

  walk(entity.components || {}, "components");
  walk(entity.component_groups || {}, "component_groups");

  for (const [name, event] of Object.entries(entity.events || {})) {
    const text = JSON.stringify(event);
    if (/(target|angry|hostile|neutral|calm|alert|attack)/i.test(name) ||
        /(target|angry|hostile|neutral|calm|alert)/i.test(text)) {
      result.events.push({ name, value: event });
    }
  }

  return result;
}

function main() {
  if (!fs.existsSync(BP)) throw new Error(`No existe: ${BP}`);
  if (!fs.existsSync(VANILLA)) throw new Error(`No existe: ${VANILLA}`);

  const vanillaFiles = findFiles(VANILLA);
  const results = [];
  const errors = [];

  for (const mob of MOBS) {
    const rubyFile = path.join(BP, `ruby_${mob}.json`);
    const vanillaMatches = vanillaFiles.filter(
      file => path.basename(file).toLowerCase() === `${mob}.json`
    );

    if (!fs.existsSync(rubyFile)) {
      errors.push({ mob, error: "No existe el JSON Ruby" });
      continue;
    }

    if (vanillaMatches.length !== 1) {
      errors.push({
        mob,
        error: vanillaMatches.length
          ? "Hay varias coincidencias vanilla"
          : "No se encontró el JSON vanilla",
        matches: vanillaMatches
      });
      continue;
    }

    try {
      const vanilla = collect(getEntity(read(vanillaMatches[0])));
      const ruby = collect(getEntity(read(rubyFile)));

      results.push({
        mob,
        vanilla,
        ruby,
        comparison: {
          vanillaTargetCount: vanilla.targets.length,
          rubyTargetCount: ruby.targets.length,
          vanillaAttackCount: vanilla.attacks.length,
          rubyAttackCount: ruby.attacks.length,
          rubyHasAllyFamily: ruby.families.includes("orespawn_ruby_ally")
        }
      });

      console.log(
        `OK ${mob}: objetivos vanilla ${vanilla.targets.length}, ` +
        `Ruby ${ruby.targets.length}`
      );
    } catch (error) {
      errors.push({ mob, error: error.message });
    }
  }

  fs.mkdirSync(REPORT_DIR, { recursive: true });

  fs.writeFileSync(REPORT, JSON.stringify({
    mode: "READ_ONLY",
    protected: ["ruby_zombie", "ruby_creeper", "ruby_warden"],
    analyzed: results.length,
    errors,
    results
  }, null, 2));

  console.log("\nAnálisis terminado. No se modificó ningún archivo.");
  console.log(`Analizados: ${results.length}/${MOBS.length}`);
  console.log(`Errores: ${errors.length}`);
  console.log(`Informe: ${REPORT}`);
}

main();