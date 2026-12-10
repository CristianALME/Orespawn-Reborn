
"use strict";

/**
 * ORESPAWN REBORN
 * Ruby Combat Selector Patcher
 *
 * Simulación:
 * node tools/patch-ruby-combat.js
 *
 * Aplicación:
 * node tools/patch-ruby-combat.js --execute
 *
 * IMPORTANTE:
 * Esta primera fase adapta selectores existentes.
 * No activa todavía los estados especiales de cada criatura.
 */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = process.cwd();
const BP = path.join(ROOT, "Orespawn_BP", "entities");
const REPORT_DIR = path.join(
    ROOT,
    "tools",
    "ruby-generator",
    "reports"
);
const REPORT_FILE = path.join(
    REPORT_DIR,
    "ruby-combat-patch-report.json"
);

const EXECUTE = process.argv.includes("--execute");

const { parseJsonc } = require(
    path.join(
        ROOT,
        "tools",
        "ruby-generator",
        "engine",
        "jsoncReader.js"
    )
);

const PROTECTED = [
    "ruby_zombie",
    "ruby_creeper",
    "ruby_warden"
];

const TARGETS = [
    "bee",
    "blaze",
    "breeze",
    "cave_spider",
    "creaking",
    "elder_guardian",
    "enderman",
    "endermite",
    "evocation_illager",
    "ghast",
    "guardian",
    "hoglin",
    "magma_cube",
    "nautilus",
    "phantom",
    "piglin",
    "piglin_brute",
    "pillager",
    "ravager",
    "shulker",
    "silverfish",
    "skeleton",
    "slime",
    "spider",
    "vex",
    "vindicator",
    "witch",
    "wolf"
];

const HOSTILE_FAMILIES = [
    "zombie",
    "husk",
    "drowned",
    "zombie_villager",
    "zoglin",
    "skeleton",
    "stray",
    "bogged",
    "wither_skeleton",
    "parched",
    "creeper",
    "spider",
    "cavespider",
    "silverfish",
    "endermite",
    "illager",
    "witch",
    "blaze",
    "ghast",
    "guardian",
    "elderguardian",
    "magmacube",
    "slime",
    "phantom",
    "vex",
    "warden",
    "breeze",
    "hoglin",
    "ravager",
    "shulker",
    "piglin_brute",
    "wither",
    "enderdragon",
    "boss",
    "orespawn_boss",
    "orespawn_hostile"
];

const SELECTORS = new Set([
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.nearest_prioritized_attackable_target",
    "minecraft:behavior.hurt_by_target"
]);

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function stable(value) {
    if (Array.isArray(value)) {
        return `[${value.map(stable).join(",")}]`;
    }

    if (value && typeof value === "object") {
        return `{${Object.keys(value)
            .sort()
            .map(key => `${JSON.stringify(key)}:${stable(value[key])}`)
            .join(",")}}`;
    }

    return JSON.stringify(value);
}

function hash(value) {
    return crypto
        .createHash("sha256")
        .update(stable(value))
        .digest("hex");
}

function makeRubyFilter() {
    return {
        all_of: [
            {
                any_of: HOSTILE_FAMILIES.map(family => ({
                    test: "is_family",
                    subject: "other",
                    value: family
                }))
            },
            {
                test: "is_family",
                subject: "other",
                operator: "!=",
                value: "player"
            },
            {
                test: "is_family",
                subject: "other",
                operator: "!=",
                value: "orespawn_ruby_ally"
            }
        ]
    };
}

function walk(value, callback, currentPath = []) {
    if (!value || typeof value !== "object") return;

    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            walk(item, callback, [...currentPath, index]);
        });
        return;
    }

    for (const [key, child] of Object.entries(value)) {
        const nextPath = [...currentPath, key];

        if (SELECTORS.has(key) && child &&
            typeof child === "object" && !Array.isArray(child)) {
            callback(child, key, nextPath);
        }

        walk(child, callback, nextPath);
    }
}

function ensureRubyFamily(entity) {
    entity.components ||= {};

    entity.components["minecraft:type_family"] ||= {
        family: []
    };

    const component =
        entity.components["minecraft:type_family"];

    if (!Array.isArray(component.family)) {
        throw new Error(
            "minecraft:type_family.family no es un array."
        );
    }

    if (!component.family.includes("orespawn_ruby_ally")) {
        component.family.push("orespawn_ruby_ally");
        return true;
    }

    return false;
}

function patchSelectors(entity) {
    const changes = [];

    walk(entity, (selector, component, selectorPath) => {
        const previous = Array.isArray(selector.entity_types)
            ? selector.entity_types
            : [];

        const replacement = previous.length
            ? previous.map(entry => {
                if (!entry || typeof entry !== "object" ||
                    Array.isArray(entry)) {
                    return {
                        filters: makeRubyFilter()
                    };
                }

                const next = clone(entry);
                next.filters = makeRubyFilter();
                return next;
            })
            : [{
                filters: makeRubyFilter()
            }];

        if (hash(selector.entity_types ?? null) !==
            hash(replacement)) {

            selector.entity_types = replacement;

            changes.push({
                component,
                path: selectorPath.join("."),
                previousEntries: previous.length,
                newEntries: replacement.length
            });
        }
    });

    return changes;
}

function collectSelectors(entity) {
    const found = [];

    walk(entity, (_selector, component, selectorPath) => {
        found.push({
            component,
            path: selectorPath.join(".")
        });
    });

    return found;
}

function collectAttackSnapshot(entity) {
    const snapshot = [];

    function visit(value, currentPath = []) {
        if (!value || typeof value !== "object") return;

        if (Array.isArray(value)) {
            value.forEach((item, index) => {
                visit(item, [...currentPath, index]);
            });
            return;
        }

        for (const [key, child] of Object.entries(value)) {
            const nextPath = [...currentPath, key];

            if (
                /(^minecraft:attack$|minecraft:behavior\.(melee|ranged|charge|leap|slime|guardian|roar)|minecraft:shooter|projectile|explode|area_attack|roar)/i.test(key)
            ) {
                snapshot.push({
                    path: nextPath.join("."),
                    value: clone(child)
                });
            }

            visit(child, nextPath);
        }
    }

    visit(entity);

    return snapshot.sort((a, b) =>
        a.path.localeCompare(b.path)
    );
}

function readDocument(file) {
    const source = fs.readFileSync(file, "utf8");
    return parseJsonc(source, file);
}

function main() {
    if (!fs.existsSync(BP)) {
        throw new Error(
            `No existe la carpeta de entidades: ${BP}`
        );
    }

    const results = [];
    let totalSelectors = 0;
    let totalChanges = 0;
    let totalFamilies = 0;

    // PREPARAR Y VALIDAR TODO EL LOTE ANTES DE ESCRIBIR.
    for (const id of TARGETS) {
        const file = path.join(BP, `ruby_${id}.json`);

        if (!fs.existsSync(file)) {
            results.push({
                entity: id,
                status: "MISSING",
                file
            });
            continue;
        }

        const document = readDocument(file);
        const entity = document["minecraft:entity"];

        if (!entity || typeof entity !== "object") {
            results.push({
                entity: id,
                status: "INVALID_ENTITY_ROOT",
                file
            });
            continue;
        }

        const beforeAttacks = hash(
            collectAttackSnapshot(entity)
        );

        const beforeSelectors = collectSelectors(entity);

        const familyAdded = ensureRubyFamily(entity);
        const changes = patchSelectors(entity);

        const afterAttacks = hash(
            collectAttackSnapshot(entity)
        );

        const afterSelectors = collectSelectors(entity);

        if (beforeAttacks !== afterAttacks) {
            throw new Error(
                `${id}: cambió el snapshot de ataques.`
            );
        }

        totalSelectors += afterSelectors.length;
        totalChanges += changes.length;
        totalFamilies += familyAdded ? 1 : 0;

        results.push({
            entity: id,
            status: "READY",
            file,
            familyAdded,
            selectorCount: afterSelectors.length,
            selectorChanges: changes,
            beforeSelectorCount: beforeSelectors.length,
            afterSelectorCount: afterSelectors.length,
            noSelectorWarning: afterSelectors.length === 0
                ? "Necesita adaptación específica de activación."
                : null,
            attackSnapshotUnchanged: true
        });
    }

    const missing = results.filter(
        item => item.status === "MISSING"
    );

    const invalid = results.filter(
        item => item.status === "INVALID_ENTITY_ROOT"
    );

    const ready = results.filter(
        item => item.status === "READY"
    );

    if (missing.length || invalid.length) {
        throw new Error(
            `Preflight incompleto. Faltan ${missing.length}; ` +
            `inválidas ${invalid.length}. No se modificó ningún archivo.`
        );
    }

    const report = {
        tool: "Ruby Combat Selector Patcher",
        mode: EXECUTE ? "EXECUTE" : "DRY_RUN",
        protectedEntities: PROTECTED,
        protectedFilesTouched: false,
        targetCount: TARGETS.length,
        ready: ready.length,
        totals: {
            selectorsFound: totalSelectors,
            selectorComponentsChanged: totalChanges,
            rubyAllyFamiliesAdded: totalFamilies
        },
        specialCases: ready
            .filter(item => item.noSelectorWarning)
            .map(item => ({
                entity: item.entity,
                warning: item.noSelectorWarning
            })),
        entities: results
    };

    if (EXECUTE) {
        for (const item of ready) {
            const source = fs.readFileSync(item.file, "utf8");
            const document = parseJsonc(source, item.file);
            const entity = document["minecraft:entity"];

            ensureRubyFamily(entity);
            patchSelectors(entity);

            const backup =
                `${item.file}.pre-ruby-combat.bak`;

            if (!fs.existsSync(backup)) {
                fs.copyFileSync(item.file, backup);
            }

            fs.writeFileSync(
                item.file,
                JSON.stringify(document, null, 2) + "\n",
                "utf8"
            );
        }
    }

    fs.mkdirSync(REPORT_DIR, {
        recursive: true
    });

    fs.writeFileSync(
        REPORT_FILE,
        JSON.stringify(report, null, 2) + "\n",
        "utf8"
    );

    console.log("\n===== RUBY COMBAT PATCHER =====");
    console.log("Modo:", report.mode);
    console.log("Entidades listas:", ready.length, "/", TARGETS.length);
    console.log("Selectores encontrados:", totalSelectors);
    console.log("Selectores adaptados:", totalChanges);
    console.log("Familias Ruby añadidas:", totalFamilies);
    console.log("Protegidas:", PROTECTED.join(", "));
    console.log("Informe:", REPORT_FILE);

    if (report.specialCases.length) {
        console.log(
            "Casos especiales:",
            report.specialCases.map(x => x.entity).join(", ")
        );
    }

    if (EXECUTE) {
        console.log(
            "\nCAMBIOS APLICADOS. Backups creados."
        );
    } else {
        console.log(
            "\nSIMULACIÓN COMPLETADA. No se modificaron entidades."
        );
        console.log(
            "Para aplicar: node tools/patch-ruby-combat.js --execute"
        );
    }
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.stack || error.message);
    process.exitCode = 1;
}
