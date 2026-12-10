"use strict";

const path = require("node:path");
const { readJsonc } = require("./engine/jsoncReader");
const {
    applyRubyCombatRules
} = require("./engine/rubyCombatRules");

const vanillaRoot =
    "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full";

const skeletonFile = path.join(
    vanillaRoot,
    "behavior_pack/entities/skeleton.json"
);

const document = readJsonc(skeletonFile);
const generated = structuredClone(document);

const changes = applyRubyCombatRules(generated);
const components = generated["minecraft:entity"].components;

console.log("\n===== RUBY COMBAT RULES TEST =====");

console.log("Componentes modificados:", changes.length);

for (const change of changes) {
    console.log("-", change.component);
}

const nearest = components[
    "minecraft:behavior.nearest_attackable_target"
].entity_types[0].filters.all_of;

const targets = nearest[0].any_of.map(item => item.value);
const excluded = nearest.slice(1).map(item => item.value);

console.log("\nOBJETIVOS:");
console.log("Mobs hostiles:", targets.length);
console.log("Incluye boss:", targets.includes("boss"));
console.log("Incluye orespawn_boss:", targets.includes("orespawn_boss"));
console.log("Incluye orespawn_hostile:", targets.includes("orespawn_hostile"));

console.log("\nEXCLUSIONES:");
console.log("Excluye jugadores:", excluded.includes("player"));
console.log("Excluye aliados Ruby:", excluded.includes("orespawn_ruby_ally"));
console.log("Excluye Enderman:", excluded.includes("enderman"));
console.log("Excluye aldeanos:", excluded.includes("villager"));
console.log("Excluye jefes:", excluded.includes("boss") || excluded.includes("orespawn_boss"));

const hurt = components[
    "minecraft:behavior.hurt_by_target"
].entity_types;

console.log("\nMISMAS REGLAS EN HURT_BY_TARGET:",
    JSON.stringify(hurt) === JSON.stringify(
        components["minecraft:behavior.nearest_attackable_target"].entity_types
    )
);

console.log("\n===== FIN DE PRUEBA =====");
