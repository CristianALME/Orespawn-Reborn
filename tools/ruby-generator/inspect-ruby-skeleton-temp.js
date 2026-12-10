const { readJsonc } = require("./engine/jsoncReader");
const SOURCES = require("./config/sources");
const path = require("node:path");

const root = path.resolve(__dirname, "output", "ruby_skeleton");
const vanillaPath = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities",
    "skeleton.json"
);
const rubyPath = path.join(root, "behavior_pack", "entities", "ruby_skeleton.json");

console.log("Ruby:", rubyPath);
console.log("Vanilla:", vanillaPath);

const vanilla = readJsonc(vanillaPath)["minecraft:entity"];
const ruby = readJsonc(rubyPath)["minecraft:entity"];

console.log("\n===== AUDITORÍA RUBY SKELETON =====");

console.log("\nESTADÍSTICAS:");
for (const key of ["minecraft:health", "minecraft:attack", "minecraft:movement", "minecraft:movement.basic"]) {
    const a = vanilla.components[key] ?? null;
    const b = ruby.components[key] ?? null;
    console.log("\n" + key);
    console.log("Vanilla:", JSON.stringify(a));
    console.log("Ruby:", JSON.stringify(b));
    console.log("Iguales:", JSON.stringify(a) === JSON.stringify(b));
}

console.log("\nFAMILIA BASE:");
console.log(JSON.stringify(ruby.components["minecraft:type_family"]?.family));

console.log("\nGRUPO BECOME_STRAY:");
console.log(JSON.stringify(ruby.component_groups?.become_stray ?? null, null, 2));

console.log("\nGRUPOS DE NIEVE Y STRAY:");
for (const [name, group] of Object.entries(ruby.component_groups ?? {})) {
    if (name.includes("powder_snow") || name.includes("stray")) {
        console.log("\n" + name);
        console.log(JSON.stringify(group, null, 2));
    }
}

console.log("\nEVENTOS STRAY Y NIEVE:");
for (const [name, event] of Object.entries(ruby.events ?? {})) {
    if (name.includes("stray") || name.includes("powder_snow")) {
        console.log("\n" + name);
        console.log(JSON.stringify(event, null, 2));
    }
}

console.log("\n===== FIN =====");
