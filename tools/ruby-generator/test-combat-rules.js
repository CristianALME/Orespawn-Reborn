
"use strict";

const path = require("path");
const { readJsonc } = require("./engine/jsoncReader");
const {
    applyRubyCombatRules,
    HOSTILE_FAMILIES,
    EXCLUDED_FAMILIES
} = require("./engine/rubyCombatRules");

const root = path.resolve(__dirname, "../..");

function check(label, condition) {
    console.log(`${condition ? "[OK]" : "[ERROR]"} ${label}`);
    return condition;
}

let failures = 0;

function assert(label, condition) {
    if (!check(label, condition)) failures++;
}

console.log("\n=== VALIDACIÓN DE REGLAS RUBY ===\n");

assert("Familia monster incluida", HOSTILE_FAMILIES.includes("monster"));
assert("Jugador excluido", EXCLUDED_FAMILIES.includes("player"));
assert("Ruby aliadas excluidas", EXCLUDED_FAMILIES.includes("orespawn_ruby_ally"));
assert("Piglin neutral excluido", EXCLUDED_FAMILIES.includes("piglin"));

for (const mob of ["wither", "warden"]) {
    const file = path.join(
        root,
        "Orespawn_BP",
        "entities",
        `ruby_${mob}.json`
    );

    const original = readJsonc(file);
    const document = structuredClone(original);
    const result = applyRubyCombatRules(document);
    const components = result.document["minecraft:entity"].components;

    console.log(`\n--- RUBY ${mob.toUpperCase()} ---`);

    const nearest = components["minecraft:behavior.nearest_attackable_target"];

    assert(`${mob}: selector de objetivos presente`, !!nearest);
    assert(`${mob}: jugador excluido del selector`,
        JSON.stringify(nearest?.entity_types).includes('"value":"player"') &&
        JSON.stringify(nearest?.entity_types).includes('"operator":"!="')
    );
    assert(`${mob}: aliados Ruby excluidos`,
        JSON.stringify(nearest?.entity_types).includes('"value":"orespawn_ruby_ally"')
    );

    if (mob === "warden") {
        assert("Warden: filtro de ira presente",
            !!components["minecraft:anger_level"]?.nuisance_filter
        );
    }

    if (mob === "wither") {
        assert("Wither: hurt_by_target conserva filtros",
            !!components["minecraft:behavior.hurt_by_target"]?.entity_types
        );
    }
}

console.log("\n==============================");
console.log(failures === 0
    ? "RESULTADO: TODAS LAS COMPROBACIONES PASARON"
    : `RESULTADO: ${failures} COMPROBACIONES FALLARON`
);
console.log("==============================\n");

process.exitCode = failures === 0 ? 0 : 1;
