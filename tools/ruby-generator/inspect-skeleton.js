const path = require("node:path");
const { readJsonc } = require("./engine/jsoncReader");

const file = path.join(
    "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full",
    "behavior_pack/entities/skeleton.json"
);

const document = readJsonc(file);
const entity = document["minecraft:entity"];

console.log("\n===== RUBY GENERATOR: SKELETON INSPECTOR =====");

console.log("\nIDENTIFICADOR:");
console.log(entity.description.identifier);

console.log("\nFAMILIAS:");
console.log(JSON.stringify(
    entity.components?.["minecraft:type_family"],
    null,
    2
));

console.log("\nCOMPONENTES DE COMBATE:");
for (const [key, value] of Object.entries(entity.components ?? {})) {
    if (
        key.includes("attack") ||
        key.includes("target") ||
        key.includes("shooter") ||
        key.includes("equipment") ||
        key.includes("equip_item") ||
        key.includes("projectile")
    ) {
        console.log("\n" + key);
        console.log(JSON.stringify(value, null, 2));
    }
}

console.log("\nGRUPOS DE COMPONENTES:");
console.log(Object.keys(entity.component_groups ?? {}));

console.log("\nEVENTOS:");
console.log(Object.keys(entity.events ?? {}));

console.log("\n===== FIN DE INSPECCIÓN =====");
